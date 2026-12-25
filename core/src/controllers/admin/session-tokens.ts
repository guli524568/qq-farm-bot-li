export {};

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { getRuntimePaths } = require('../../config/runtime-paths');
const adminStore = require('../../models/admin-store');
const { writeJsonFileAtomic } = require('../../services/json-db');

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_MAX_SESSIONS = 512;

export interface PersistentTokenSetOptions {
    filePath?: string;
    getFingerprint?: () => string;
    now?: () => number;
    ttlMs?: number;
    maxSessions?: number;
}

export interface PersistentTokenSet {
    add: (token: string, userId?: string) => PersistentTokenSet;
    has: (token: string) => boolean;
    getUserId: (token: string) => string | null;
    revokeUser: (userId: string, exceptToken?: string) => number;
    delete: (token: string) => boolean;
    clear: () => void;
    readonly size: number;
    snapshot: () => { has: (token: string) => boolean };
}

interface SessionRecord {
    issuedAt: number;
    userId: string;
}

interface PersistedSessionEntry {
    hash: string;
    issuedAt: number;
    userId?: string;
}

function hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function defaultSessionFilePath(): string {
    return path.join(getRuntimePaths().runtimeDir, 'admin-sessions.json');
}

function createPersistentTokenSet(options: PersistentTokenSetOptions = {}): PersistentTokenSet {
    const filePath = path.resolve(options.filePath || defaultSessionFilePath());
    const getFingerprint = options.getFingerprint || (() => adminStore.getCredentialFingerprint());
    const now = options.now || Date.now;
    const ttlMs = Math.max(1000, Number(options.ttlMs) || DEFAULT_TTL_MS);
    const maxSessions = Math.max(1, Number(options.maxSessions) || DEFAULT_MAX_SESSIONS);

    let credentialFingerprint = '';
    const sessions = new Map<string, SessionRecord>();

    const persist = (): void => {
        const list: PersistedSessionEntry[] = Array.from(
            sessions,
            ([hash, record]) => ({ hash, issuedAt: record.issuedAt, userId: record.userId }),
        );
        writeJsonFileAtomic(filePath, { credentialFingerprint, sessions: list });
        if (process.platform !== 'win32') fs.chmodSync(filePath, 0o600);
    };

    const pruneExpired = (currentTime: number): boolean => {
        let changed = false;
        for (const [hash, record] of sessions.entries()) {
            if (!hash || !Number.isFinite(record.issuedAt) || currentTime - record.issuedAt >= ttlMs) {
                sessions.delete(hash);
                changed = true;
            }
        }
        return changed;
    };

    const ensureFingerprintCurrent = (): boolean => {
        const expected = getFingerprint();
        if (expected !== credentialFingerprint) {
            sessions.clear();
            credentialFingerprint = expected;
            persist();
            return false;
        }
        return true;
    };

    const isEntryValid = (hash: string): SessionRecord | null => {
        if (!ensureFingerprintCurrent()) return null;
        const currentTime = now();
        const record = sessions.get(hash);
        if (!record) return null;
        if (currentTime - record.issuedAt >= ttlMs) {
            sessions.delete(hash);
            pruneExpired(currentTime);
            persist();
            return null;
        }
        return record;
    };

    const loadInitial = (): void => {
        const currentTime = now();
        credentialFingerprint = getFingerprint();
        try {
            if (!fs.existsSync(filePath)) return;
            const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            if (!parsed || typeof parsed !== 'object') return;
            if (parsed.credentialFingerprint !== credentialFingerprint) {
                persist();
                return;
            }
            if (!Array.isArray(parsed.sessions)) return;
            for (const item of parsed.sessions) {
                const hash = typeof item?.hash === 'string' ? item.hash.trim() : '';
                const issuedAt = Number(item?.issuedAt);
                const userId = typeof item?.userId === 'string' && item.userId.trim() ? item.userId.trim() : 'admin';
                if (!/^[a-f0-9]{64}$/i.test(hash) || !Number.isFinite(issuedAt)) continue;
                if (currentTime - issuedAt < ttlMs) {
                    sessions.set(hash, { issuedAt, userId });
                }
            }
            if (sessions.size > maxSessions) {
                const sorted = [...sessions.entries()].sort((a, b) => b[1].issuedAt - a[1].issuedAt).slice(0, maxSessions);
                sessions.clear();
                for (const [hash, record] of sorted) sessions.set(hash, record);
                persist();
            } else if (sessions.size !== parsed.sessions.length) {
                persist();
            }
        } catch {
            sessions.clear();
        }
    };

    loadInitial();

    const api: PersistentTokenSet = {
        add(rawToken: string, userId?: string): PersistentTokenSet {
            const token = String(rawToken || '').trim();
            if (!token) return api;
            ensureFingerprintCurrent();
            const currentTime = now();
            pruneExpired(currentTime);
            const hash = hashToken(token);
            sessions.delete(hash);
            while (sessions.size >= maxSessions) {
                const oldestKey = sessions.keys().next().value;
                if (!oldestKey) break;
                sessions.delete(oldestKey);
            }
            const uid = String(userId || 'admin').trim() || 'admin';
            sessions.set(hash, { issuedAt: currentTime, userId: uid });
            persist();
            return api;
        },

        has(rawToken: string): boolean {
            const token = String(rawToken || '').trim();
            if (!token) return false;
            return isEntryValid(hashToken(token)) !== null;
        },

        getUserId(rawToken: string): string | null {
            const token = String(rawToken || '').trim();
            if (!token) return null;
            const record = isEntryValid(hashToken(token));
            return record ? record.userId : null;
        },

        revokeUser(userId: string, exceptToken?: string): number {
            const uid = String(userId || '').trim();
            if (!uid) return 0;
            const keepHash = exceptToken ? hashToken(exceptToken) : '';
            let removed = 0;
            for (const [hash, record] of sessions.entries()) {
                if (record.userId === uid && hash !== keepHash) {
                    sessions.delete(hash);
                    removed++;
                }
            }
            if (removed > 0) persist();
            return removed;
        },

        delete(rawToken: string): boolean {
            const token = String(rawToken || '').trim();
            if (!token) return false;
            const removed = sessions.delete(hashToken(token));
            if (removed) persist();
            return removed;
        },

        clear(): void {
            sessions.clear();
            credentialFingerprint = getFingerprint();
            persist();
        },

        get size(): number {
            ensureFingerprintCurrent();
            if (pruneExpired(now())) persist();
            return sessions.size;
        },

        snapshot(): { has: (rawToken: string) => boolean } {
            ensureFingerprintCurrent();
            pruneExpired(now());
            const frozen = new Set(sessions.keys());
            return {
                has(rawToken: string): boolean {
                    const token = String(rawToken || '').trim();
                    return Boolean(token) && frozen.has(hashToken(token));
                },
            };
        },
    };

    return api;
}

module.exports = { createPersistentTokenSet };
