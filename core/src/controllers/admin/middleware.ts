import type { NextFunction, Request, Response } from 'express';
import type { AdminContext } from './context';
export {};

const crypto = require('node:crypto');
const store = require('../../models/store');
const userStore = require('../../models/user-store');
const { normalizeAccountRef, resolveAccountId } = require('../../services/account-resolver');
const {
    runWithAuth,
    getCurrentAuth,
    isAdminAuth,
    filterAccountsForAuth,
    createForbiddenError,
} = require('../../services/auth-context');

interface AuthenticatedRequest extends Request {
    adminToken?: string;
}

interface AuthSession {
    token: string;
    userId: string;
    username: string;
    role: 'admin' | 'user';
}

function getClientIp(req: Request): string {
    const cfIp = req.headers['cf-connecting-ip'];
    if (cfIp) return String(cfIp).trim();
    const realIp = req.headers['x-real-ip'];
    if (realIp) return String(realIp).trim();
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
        const first = String(forwarded).split(',').map(item => item.trim()).find(Boolean);
        if (first) return first;
    }
    const address = req.ip || (req as any).connection?.remoteAddress || req.socket?.remoteAddress;
    return String(address || 'unknown').replace(/^::ffff:/, '');
}

const issueToken = (): string => crypto.randomBytes(24).toString('hex');

function ensureSessionMap(ctx: AdminContext): Map<string, AuthSession> {
    if (!ctx.sessions || typeof ctx.sessions.get !== 'function') {
        (ctx as any).sessions = new Map();
    }
    return ctx.sessions;
}

function tokenStoreHas(ctx: AdminContext, token: string): boolean {
    try {
        const tokens: any = ctx.tokens;
        return !!tokens && typeof tokens.has === 'function' && tokens.has(token);
    } catch {
        return false;
    }
}

function findSession(ctx: AdminContext, token: string): AuthSession | null {
    const raw = String(token || '').trim();
    if (!raw) return null;
    const sessionMap = ensureSessionMap(ctx);
    const tokens: any = ctx.tokens as any;

    let userId: string | null = null;
    if (tokens && typeof tokens.getUserId === 'function') {
        userId = tokens.getUserId(raw);
        if (!userId) {
            sessionMap.delete(raw);
            return null;
        }
    } else if (tokenStoreHas(ctx, raw)) {
        // 兼容测试桩 / 内存 Set 形式的 token 容器：若已有会话缓存用缓存归属，否则按管理员处理。
        userId = String(sessionMap.get(raw)?.userId || 'admin');
    } else {
        sessionMap.delete(raw);
        return null;
    }

    let record: any = null;
    try {
        record = userStore.getUserRecordById(String(userId));
    } catch {
        record = null;
    }
    if (!record && String(userId) !== 'admin') {
        sessionMap.delete(raw);
        return null;
    }
    const session: AuthSession = record
        ? {
            token: raw,
            userId: String(record.id),
            username: String(record.username || ''),
            role: record.role === 'admin' ? 'admin' : 'user',
        }
        : { token: raw, userId: 'admin', username: 'admin', role: 'admin' };
    sessionMap.set(raw, session);
    return session;
}

function createSession(ctx: AdminContext, user: { id: string; username: string; role: string }): AuthSession {
    const token = issueToken();
    const session: AuthSession = {
        token,
        userId: String(user.id || ''),
        username: String(user.username || ''),
        role: user.role === 'admin' ? 'admin' : 'user',
    };
    const tokens: any = ctx.tokens as any;
    if (tokens && typeof tokens.add === 'function') tokens.add(token, session.userId);
    ensureSessionMap(ctx).set(token, session);
    return session;
}

function deleteSession(ctx: AdminContext, token: string): void {
    const raw = String(token || '').trim();
    if (!raw) return;
    const tokens: any = ctx.tokens as any;
    if (tokens && typeof tokens.delete === 'function') tokens.delete(raw);
    ensureSessionMap(ctx).delete(raw);
}

function revokeUserSessions(ctx: AdminContext, userId: string, exceptToken?: string): number {
    const uid = String(userId || '').trim();
    if (!uid) return 0;
    let count = 0;
    const tokens: any = ctx.tokens as any;
    if (tokens && typeof tokens.revokeUser === 'function') {
        count += Number(tokens.revokeUser(uid, exceptToken) || 0);
    }
    for (const [tok, session] of ensureSessionMap(ctx).entries()) {
        if (session.userId === uid && tok !== exceptToken) {
            sessionMapDelete(ctx, tok);
            count++;
        }
    }
    if (ctx.io && ctx.io.sockets && ctx.io.sockets.sockets) {
        for (const socket of ctx.io.sockets.sockets.values()) {
            const socketToken = String((socket.data as any)?.adminToken || '');
            const socketAuth = (socket.data as any)?.authUser;
            if (!socketToken) continue;
            if (exceptToken && socketToken === exceptToken) continue;
            if ((socketAuth && String(socketAuth.userId || '') === uid) || (tokens && typeof tokens.has === 'function' && !tokens.has(socketToken))) {
                socket.disconnect(true);
            }
        }
    }
    return count;
}

function sessionMapDelete(ctx: AdminContext, token: string): void {
    const tokens: any = ctx.tokens as any;
    if (tokens && typeof tokens.delete === 'function') tokens.delete(token);
    ensureSessionMap(ctx).delete(token);
}

function getSessionRejection(session: AuthSession | null | undefined): { reason: string; message: string; status: number; revoke: boolean } | null {
    if (!session) return { reason: 'unauthorized', message: '登录已失效，请重新登录', status: 401, revoke: false };
    if (session.role === 'admin') return null;
    let record: any = null;
    try {
        record = userStore.getUserRecordById(String(session.userId || ''));
    } catch {
        record = null;
    }
    if (!record) return { reason: 'user_not_found', message: '账号不存在或已被删除，请重新登录', status: 401, revoke: true };
    if (record.status === 'disabled') return { reason: 'disabled', message: '账号已被禁用，请联系管理员', status: 403, revoke: true };
    try {
        if (userStore.isUserExpired(record)) {
            return { reason: 'expired', message: '账号已到期，请使用卡密续费后继续使用', status: 403, revoke: false };
        }
    } catch { /* 到期检查异常时不误拦 */ }
    return null;
}

// 到期用户仍然允许查询自己的信息、续费和退出登录，其他业务接口一律拦截。
const EXPIRED_ALLOWED_PATHS = new Set(['/user/renew', '/user/me', '/logout', '/auth/validate']);

function createAuthRequired(ctx: AdminContext) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
        const token = String(req.headers['x-admin-token'] || '');
        const session = token ? findSession(ctx, token) : null;
        if (!session) {
            res.status(401).json({ ok: false, error: 'Unauthorized' });
            return;
        }
        const rejection = getSessionRejection(session);
        if (rejection) {
            const rawPath = String(req.path || req.originalUrl || '').split('?')[0];
            const normalizedPath = rawPath.replace(/^\/api(?=\/)/, '');
            const isExpiredSelfService = rejection.reason === 'expired' && (EXPIRED_ALLOWED_PATHS.has(normalizedPath) || EXPIRED_ALLOWED_PATHS.has(rawPath));
            if (!isExpiredSelfService) {
                if (rejection.revoke) {
                    try { deleteSession(ctx, token); } catch { /* ignore */ }
                }
                res.status(rejection.status).json({ ok: false, error: rejection.message, errorType: rejection.reason });
                return;
            }
        }
        req.adminToken = token;
        (req as any).authUser = session;
        runWithAuth(session, () => next());
    };
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
    const auth = (req as any).authUser || getCurrentAuth();
    if (!isAdminAuth(auth)) {
        res.status(403).json({ ok: false, error: '仅管理员可执行此操作', errorType: 'forbidden' });
        return;
    }
    next();
}

function getAccountList(ctx: AdminContext): any[] {
    let list: any[] = [];
    try {
        if (ctx.provider && typeof ctx.provider.getAccounts === 'function') {
            const data = ctx.provider.getAccounts();
            if (Array.isArray(data?.accounts)) list = data.accounts;
        }
    } catch {
        // Fall back to persistent storage.
    }
    if (!list.length) {
        try {
            const data = store.getAccounts ? store.getAccounts() : { accounts: [] };
            list = Array.isArray(data.accounts) ? data.accounts : [];
        } catch {
            list = [];
        }
    }
    return filterAccountsForAuth(list);
}

function getAccountIds(ctx: AdminContext): string[] {
    return getAccountList(ctx).map((account: any) => String(account.id || '')).filter(Boolean);
}

const isSoftRuntimeError = (err: any): boolean => {
    const message = String(typeof err === 'string' ? err : err?.message || '');
    return message === '账号未运行' || message === 'API Timeout';
};

function isGatewayProtocolError(err: any): boolean {
    const message = String(typeof err === 'string' ? err : err?.message || '').trim();
    return String(err?.name || '') === 'GatewayError'
        || typeof err?.errorMessage === 'string'
        || typeof err?.error_message === 'string'
        || /^(?:[\w-]+\.)+[\w-]+(?:\s+.*?)?\bcode=\d+(?:\s|$)/.test(message);
}

function getProtocolErrorMessage(err: any): string {
    const direct = String(err?.errorMessage || err?.error_message || '').trim();
    if (direct) return direct;

    const message = String(typeof err === 'string' ? err : err?.message || '').trim();
    if (!isGatewayProtocolError(err)) return '';
    return message.match(/\bcode=\d+\b\s*(.*)$/)?.[1]?.trim() || '';
}

function handleApiError(res: Response, err: any): void {
    const protocolMessage = getProtocolErrorMessage(err);
    const payload: any = {
        ok: false,
        error: protocolMessage || (typeof err === 'string' ? err : err?.message) || 'Unknown error',
    };
    if (protocolMessage) payload.errorMessage = protocolMessage;
    const errorCode = Number(err?.code);
    if (Number.isFinite(errorCode) && errorCode !== 0) payload.errorCode = errorCode;
    const httpStatus = Number(err?.status || err?.statusCode);
    if (Number.isFinite(httpStatus) && httpStatus >= 400 && httpStatus < 600) {
        res.status(httpStatus).json(payload);
        return;
    }
    if (isSoftRuntimeError(err) || isGatewayProtocolError(err)) {
        res.json(payload);
        return;
    }
    res.status(500).json(payload);
}

function resolveAccId(ctx: AdminContext, rawRef: any): string {
    const input = normalizeAccountRef(rawRef);
    if (!input) return '';
    if (input === 'all') {
        const auth = getCurrentAuth();
        if (auth && !isAdminAuth(auth)) throw createForbiddenError('普通用户必须指定自己的账号');
        return '';
    }
    const auth = getCurrentAuth();
    if (auth && !isAdminAuth(auth)) {
        const list = getAccountList(ctx);
        const resolved = ctx.provider && typeof ctx.provider.resolveAccountId === 'function'
            ? normalizeAccountRef(ctx.provider.resolveAccountId(input))
            : '';
        const matched = list.find((account: any) => String(account.id || '') === (resolved || input));
        if (!matched) throw createForbiddenError('账号不存在或无权访问');
        return String(matched.id);
    }
    if (ctx.provider && typeof ctx.provider.resolveAccountId === 'function') {
        const resolvedByProvider = normalizeAccountRef(ctx.provider.resolveAccountId(input));
        if (resolvedByProvider) return resolvedByProvider;
    }
    return resolveAccountId(getAccountList(ctx), input) || input;
}

function getAccId(ctx: AdminContext, req: Request): string {
    return resolveAccId(ctx, req.headers['x-account-id']);
}

function buildKnownFriendGidSettings(accountId: string): {
    knownFriendGids: any[];
    knownFriendGidSyncCooldownSec: number;
    friendsListCacheTtlSec: number;
} {
    return {
        knownFriendGids: store.getKnownFriendGids(accountId),
        knownFriendGidSyncCooldownSec: store.getKnownFriendGidSyncCooldownSec(accountId),
        friendsListCacheTtlSec: store.getFriendsListCacheTtlSec(accountId),
    };
}

module.exports = {
    getClientIp,
    issueToken,
    createAuthRequired,
    requireAdmin,
    findSession,
    createSession,
    deleteSession,
    revokeUserSessions,
    getSessionRejection,
    getCurrentAuth,
    isAdminAuth,
    filterAccountsForAuth,
    getAccountList,
    getAccountIds,
    isSoftRuntimeError,
    isGatewayProtocolError,
    getProtocolErrorMessage,
    handleApiError,
    resolveAccId,
    getAccId,
    buildKnownFriendGidSettings,
};
