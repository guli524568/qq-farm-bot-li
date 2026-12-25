/**
 * Socket.IO setup and realtime emit functions.
 */
import type { AdminContext } from './context';
export {};

const fs = require('node:fs');
const path = require('node:path');
const { Server } = require('socket.io');
const SocketIOServer = Server;
const { getRuntimePaths } = require('../../config/runtime-paths');
const { getActiveWebBuildId } = require('./web-version');
const { createRealtimeLogBatcher } = require('../../services/realtime-log-batcher');

/** 日志合并窗口：单条日志最多晚这么久到达面板，换取广播次数下降一个量级。 */
const LOG_BATCH_INTERVAL_MS = 300;
/** 单账号单批次上限：离线/断连期间不让缓冲无限涨。 */
const LOG_BATCH_MAX_PER_ACCOUNT = 200;

const realtimeLogBatcher = createRealtimeLogBatcher({
    intervalMs: LOG_BATCH_INTERVAL_MS,
    maxPerAccount: LOG_BATCH_MAX_PER_ACCOUNT,
});

const {
    resolveAccId,
    findSession,
    getSessionRejection,
    getAccountList,
} = require('./middleware');
const { runWithAuth } = require('../../services/auth-context');

function applySocketSubscription(ctx: AdminContext, socket: any, accountRef: string = ''): void {
    runWithAuth(socket.data.authUser || null, () => {
        const incoming = String(accountRef || '').trim();
        let resolved = '';
        let isAll = !incoming || incoming === 'all';
        if (!isAll) {
            try {
                resolved = resolveAccId(ctx, incoming) || '';
            } catch {
                resolved = '';
            }
            if (!resolved) {
                socket.emit('subscribed', { accountId: incoming, error: '账号不存在或无权访问' });
                return;
            }
        }

        for (const room of Array.from(socket.rooms as Set<string>)) {
            if (room.startsWith('account:')) socket.leave(room);
        }
        socket.data.subscribedAll = isAll;
        socket.data.accountId = resolved;

        if (isAll) {
            // 普通用户与管理员都只加入自己有权限的账号房间，避免共享房间串数据。
            const list = getAccountList(ctx);
            for (const account of list) {
                if (account && account.id) socket.join(`account:${account.id}`);
            }
        } else {
            socket.join(`account:${resolved}`);
        }
        socket.emit('subscribed', { accountId: resolved || 'all' });

        try {
            const targetId = socket.data.accountId || '';
            if (targetId && ctx.provider && typeof ctx.provider.getStatus === 'function') {
                const currentStatus = ctx.provider.getStatus(targetId);
                socket.emit('status:update', { accountId: targetId, status: currentStatus });
            }
            if (ctx.provider && typeof ctx.provider.getLogs === 'function') {
                let currentLogs: any[] = ctx.provider.getLogs(targetId || 'all', { limit: 500 });
                if (!Array.isArray(currentLogs)) currentLogs = [];
                socket.emit('logs:snapshot', {
                    accountId: targetId || 'all',
                    logs: currentLogs,
                });
            }
            if (ctx.provider && typeof ctx.provider.getAccountLogs === 'function') {
                let currentAccountLogs: any[] = ctx.provider.getAccountLogs(100);
                if (!Array.isArray(currentAccountLogs)) currentAccountLogs = [];
                socket.emit('account-logs:snapshot', {
                    logs: currentAccountLogs,
                });
            }
        } catch {
            // ignore snapshot push errors
        }
    });
}

function setupSocketIO(ctx: AdminContext): void {
    ctx.io = new SocketIOServer(ctx.server as any, {
        path: '/socket.io',
        cors: {
            origin: '*',
            methods: ['GET', 'POST'],
            allowedHeaders: ['x-admin-token', 'x-account-id'],
        },
    });

    ctx.io.use((socket: any, next: (err?: Error) => void) => {
        const authToken = socket.handshake.auth && socket.handshake.auth.token
            ? String(socket.handshake.auth.token)
            : '';
        const headerToken = socket.handshake.headers && socket.handshake.headers['x-admin-token']
            ? String(socket.handshake.headers['x-admin-token'])
            : '';
        const token = authToken || headerToken;
        const session = token ? findSession(ctx, token) : null;
        if (!session) {
            return next(new Error('Unauthorized'));
        }
        const rejection = getSessionRejection(session);
        if (rejection) {
            return next(new Error(rejection.message));
        }
        socket.data.adminToken = token;
        socket.data.authUser = session;
        return next();
    });

    let lastNotifiedBuildId = getActiveWebBuildId();
    let webWatchTimer: ReturnType<typeof setTimeout> | null = null;
    let webWatcher: any = null;

    const notifyIfWebChanged = () => {
        const nextBuildId = getActiveWebBuildId();
        if (nextBuildId && nextBuildId !== lastNotifiedBuildId) {
            lastNotifiedBuildId = nextBuildId;
            ctx.io?.emit('panel:version', { webBuildId: nextBuildId, ts: Date.now() });
        }
    };

    try {
        const pointerFile = getRuntimePaths().webRootPointerFile;
        const pointerDir = path.dirname(pointerFile);
        const pointerName = path.basename(pointerFile);
        if (fs.existsSync(pointerDir)) {
            webWatcher = fs.watch(pointerDir, (_eventType: string, filename: string | Buffer | null) => {
                if (filename && String(filename) !== pointerName) return;
                if (webWatchTimer) clearTimeout(webWatchTimer);
                webWatchTimer = setTimeout(notifyIfWebChanged, 150);
                webWatchTimer.unref?.();
            });
            webWatcher.unref?.();
            webWatcher.on?.('error', () => {
                // ignore watcher errors on ephemeral filesystems
            });
        }
    } catch {
        // ignore fs.watch unsupported environments
    }

    ctx.server?.once('close', () => {
        // 面板关掉时丢掉未发出的日志批次，别留一个定时器吊住进程。
        realtimeLogBatcher.reset();
        if (webWatchTimer) {
            clearTimeout(webWatchTimer);
            webWatchTimer = null;
        }
        try {
            webWatcher?.close?.();
        } catch {
            // ignore close error
        }
        webWatcher = null;
    });

    ctx.io.on('connection', (socket: any) => {
        const initialAccountRef = (socket.handshake.auth && socket.handshake.auth.accountId)
            || (socket.handshake.query && socket.handshake.query.accountId)
            || '';
        applySocketSubscription(ctx, socket, initialAccountRef);
        socket.emit('ready', { ok: true, ts: Date.now(), webBuildId: getActiveWebBuildId() });

        socket.on('subscribe', (payload: any) => {
            const fresh = findSession(ctx, socket.data.adminToken);
            if (!fresh || getSessionRejection(fresh)) return socket.disconnect(true);
            socket.data.authUser = fresh;
            const body = (payload && typeof payload === 'object') ? payload : {};
            applySocketSubscription(ctx, socket, body.accountId || '');
        });
    });
}

function emitRealtimeStatus(ctx: AdminContext, accountId: string, status: any): void {
    if (!ctx.io) return;
    const id = String(accountId || '').trim();
    if (!id) return;

    // 推送到特定账号房间（只有订阅了该账号的用户能收到）
    ctx.io.to(`account:${id}`).emit('status:update', { accountId: id, status });
}

function emitRealtimeLog(ctx: AdminContext, entry: any): void {
    if (!ctx.io) return;
    const payload = (entry && typeof entry === 'object') ? entry : {};
    const id = String(payload.accountId || '').trim();

    // 如果没有指定账号ID，不推送给任何人（防止数据泄露）
    if (!id) return;

    // 逐条 emit 会在日志密集时把主线程占满（每条日志 = socket 序列化 + 广播全部
    // 订阅者）。这里按账号分桶，300ms 内合并成一条 log:batch 再发；前端同时兼容
    // 旧的 log:new，面板会自动按帧合并渲染。
    const io = ctx.io;
    realtimeLogBatcher.setEmitter((accountId: string, logs: any[]) => {
        io.to(`account:${accountId}`).emit('log:batch', { accountId, logs });
    });
    realtimeLogBatcher.push(id, payload);
}

function emitRealtimeAccountLog(ctx: AdminContext, entry: any): void {
    if (!ctx.io) return;
    const payload = (entry && typeof entry === 'object') ? entry : {};
    const id = String(payload.accountId || '').trim();

    // 如果没有指定账号ID，不推送给任何人（防止数据泄露）
    if (!id) return;

    // 推送到特定账号房间（只有订阅了该账号的用户能收到）
    ctx.io.to(`account:${id}`).emit('account-log:new', payload);
}

module.exports = {
    setupSocketIO,
    emitRealtimeStatus,
    emitRealtimeLog,
    emitRealtimeAccountLog,
};
