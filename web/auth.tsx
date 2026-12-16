import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Cloud, KeyRound, LogIn, LogOut, RefreshCw, UserRound, X } from "lucide-react";
import { App } from "../client/src/App";
import { activateGuest, getSessionSnapshot, signIn, signOutLocal, subscribeSession } from "./session";

type AuthMode = "login" | "register";
type GateMode = "checking" | "auth" | "app";

const authStyles = `
.echo-auth { min-height: 100dvh; display: grid; place-items: center; padding: 32px 18px; background: radial-gradient(circle at 15% 0%, #e4ecff 0, transparent 38%), radial-gradient(circle at 100% 100%, #eadcff 0, transparent 42%), var(--bg); }
.echo-auth-card { width: min(100%, 430px); padding: clamp(24px, 6vw, 42px); background: color-mix(in srgb, var(--surface) 94%, white); border: 1px solid #dbe4ff; border-radius: 30px; box-shadow: 0 24px 70px #273b8a22; }
.echo-auth-brand { display: flex; align-items: center; gap: 12px; margin-bottom: 28px; }
.echo-auth-mark { display: grid; place-items: center; width: 48px; height: 48px; color: white; background: linear-gradient(145deg, #0057ff, #7c3aed); border-radius: 16px; box-shadow: 0 9px 20px #315de844; }
.echo-auth-brand strong { display: block; color: var(--text); font-size: 22px; font-weight: 950; letter-spacing: -.03em; }
.echo-auth-brand small { display: block; margin-top: 2px; color: var(--dim); font-size: 12px; font-weight: 750; }
.echo-auth h1 { margin: 0; font-size: clamp(26px, 7vw, 34px); line-height: 1.12; letter-spacing: -.04em; }
.echo-auth-lead { margin: 10px 0 24px; color: var(--dim); line-height: 1.55; }
.echo-auth-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; padding: 4px; margin-bottom: 20px; background: var(--bg); border-radius: 14px; }
.echo-auth-tabs button { min-height: 42px; border: 0; border-radius: 10px; background: transparent; color: var(--dim); font-weight: 850; cursor: pointer; }
.echo-auth-tabs button[aria-selected=true] { background: var(--surface); color: var(--accent); box-shadow: 0 2px 8px #24377e14; }
.echo-auth-form { display: grid; gap: 15px; }
.echo-auth-field { display: grid; gap: 7px; color: var(--text); font-size: 14px; font-weight: 850; }
.echo-auth-field input { width: 100%; min-height: 48px; padding: 0 14px; border: 1px solid #ced9f7; border-radius: 13px; outline: none; background: var(--surface); color: var(--text); font: inherit; font-weight: 600; }
.echo-auth-field input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px #0057ff22; }
.echo-auth-help { margin: -5px 0 0; color: var(--dim); font-size: 12px; line-height: 1.45; }
.echo-auth-error, .echo-auth-success { padding: 11px 13px; border-radius: 12px; font-size: 13px; font-weight: 700; line-height: 1.45; }
.echo-auth-error { background: #fff0f5; color: #a12858; }
.echo-auth-success { background: #e8faf4; color: #08745b; }
.echo-auth-submit, .echo-auth-guest { width: 100%; min-height: 50px; border: 0; border-radius: 14px; font: inherit; font-weight: 900; cursor: pointer; }
.echo-auth-submit { color: white; background: linear-gradient(100deg, #0057ff, #6841e8); box-shadow: 0 10px 18px #315de833; }
.echo-auth-submit:disabled, .echo-auth-guest:disabled { cursor: wait; opacity: .65; }
.echo-auth-guest { border: 1px solid #d2dcfa; color: var(--accent); background: var(--surface); }
.echo-auth-divider { display: flex; align-items: center; gap: 10px; margin: 17px 0; color: var(--dim); font-size: 12px; font-weight: 800; }
.echo-auth-divider::before, .echo-auth-divider::after { content: ""; height: 1px; flex: 1; background: var(--border); }
.echo-auth-loading { display: grid; place-items: center; gap: 13px; min-height: 100dvh; color: var(--dim); font-weight: 800; }
.echo-auth-spinner { width: 30px; height: 30px; border: 3px solid #d6e0ff; border-top-color: var(--accent); border-radius: 50%; animation: echo-auth-spin .8s linear infinite; }
.echo-account { position: fixed; top: calc(10px + var(--safe-top)); right: max(12px, env(safe-area-inset-right)); z-index: 10; }
.echo-account-trigger { display: flex; align-items: center; gap: 7px; min-height: 38px; max-width: min(58vw, 250px); padding: 6px 11px 6px 8px; border: 1px solid #d7e0fa; border-radius: 999px; background: color-mix(in srgb, var(--surface) 93%, transparent); color: var(--text); box-shadow: 0 7px 22px #24377e16; cursor: pointer; font: inherit; font-size: 12px; font-weight: 850; }
.echo-account-trigger span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.echo-account-avatar { display: grid; flex: 0 0 auto; place-items: center; width: 25px; height: 25px; color: white; background: linear-gradient(145deg, #0057ff, #7c3aed); border-radius: 50%; }
.echo-account-sync { color: var(--dim); font-size: 11px; font-weight: 700; }
.echo-account-guest { color: var(--accent); }
.echo-account-panel { position: absolute; top: 46px; right: 0; width: min(88vw, 340px); padding: 18px; border: 1px solid #d7e0fa; border-radius: 21px; background: var(--surface); box-shadow: 0 18px 48px #15265b2e; }
.echo-account-panel h2 { margin: 0; font-size: 18px; }
.echo-account-panel p { margin: 4px 0 15px; color: var(--dim); font-size: 13px; }
.echo-account-panel form { display: grid; gap: 11px; }
.echo-account-panel label { display: grid; gap: 5px; color: var(--text); font-size: 12px; font-weight: 800; }
.echo-account-panel input { min-height: 42px; padding: 0 11px; border: 1px solid #ced9f7; border-radius: 11px; outline: none; background: var(--bg); color: var(--text); font: inherit; }
.echo-account-panel input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px #0057ff22; }
.echo-account-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; }
.echo-account-actions button { min-height: 40px; border: 0; border-radius: 11px; font: inherit; font-size: 13px; font-weight: 850; cursor: pointer; }
.echo-account-actions button:first-child { color: var(--accent); background: var(--blue-soft); }
.echo-account-actions button:last-child { color: #a12858; background: #fff0f5; }
@keyframes echo-auth-spin { to { transform: rotate(360deg); } }
@media (max-width: 560px) { .echo-account-trigger .echo-account-sync { display: none; } }
`;

async function apiRequest(path: string, init?: RequestInit) {
  const response = await fetch(path, { ...init, credentials: "same-origin", headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const body = await response.json().catch(() => ({})) as { error?: string; username?: string };
  if (!response.ok) throw new Error(body.error ?? "操作失败，请稍后重试。");
  return body;
}

function Loading() {
  return <div className="echo-auth-loading" aria-live="polite"><span className="echo-auth-spinner"/><span>正在打开 Echo… Loading</span></div>;
}

function AuthForm({ onGuest, onSignedIn }: { onGuest: () => void; onSignedIn: (username: string) => Promise<void> }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const register = mode === "register";
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const result = await apiRequest(`/api/auth/${register ? "register" : "login"}`, { method: "POST", body: JSON.stringify({ username: username.trim(), password }) });
      if (!result.username) throw new Error("账号响应无效，请重试。");
      await onSignedIn(result.username);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "操作失败，请稍后重试。"); }
    finally { setPending(false); }
  }
  function changeMode(next: AuthMode) { setMode(next); setError(""); }
  return <main className="echo-auth">
    <style>{authStyles}</style>
    <section className="echo-auth-card" aria-labelledby="echo-auth-title">
      <div className="echo-auth-brand"><span className="echo-auth-mark"><Cloud size={27} strokeWidth={2.8}/></span><div><strong>回声英语 Echo</strong><small>Speak, learn, remember · 开口学，记得牢</small></div></div>
      <h1 id="echo-auth-title">{register ? "创建你的学习账号" : "欢迎回来"}</h1>
      <p className="echo-auth-lead">{register ? "注册后进度会安全同步到云端。" : "登录后继续你的单词与口语练习。"}<br/><span lang="en">{register ? "Sync your progress across devices." : "Pick up where you left off."}</span></p>
      <div className="echo-auth-tabs" role="tablist" aria-label="账号操作">
        <button type="button" role="tab" aria-selected={!register} onClick={() => changeMode("login")}>登录 <span lang="en">Sign in</span></button>
        <button type="button" role="tab" aria-selected={register} onClick={() => changeMode("register")}>注册 <span lang="en">Register</span></button>
      </div>
      <form className="echo-auth-form" onSubmit={submit}>
        <label className="echo-auth-field">用户名 <span lang="en">Username</span><input required autoComplete={register ? "username" : "username"} minLength={3} maxLength={20} pattern="[A-Za-z0-9_]{3,20}" value={username} onChange={event => setUsername(event.target.value)} placeholder="3–20 位字母、数字或下划线" /></label>
        <label className="echo-auth-field">密码 <span lang="en">Password</span><input required type="password" autoComplete={register ? "new-password" : "current-password"} minLength={8} maxLength={64} value={password} onChange={event => setPassword(event.target.value)} placeholder="至少 8 位 · 8–64 characters" /></label>
        {register && <p className="echo-auth-help">密码长度 8–64 位，可使用字母、数字和符号。<span lang="en">Use 8–64 characters.</span></p>}
        {error && <div className="echo-auth-error" role="alert">{error}</div>}
        <button className="echo-auth-submit" type="submit" disabled={pending}>{pending ? "正在同步… Signing in" : register ? "创建账号 · Register" : "登录 · Sign in"}</button>
      </form>
      <div className="echo-auth-divider"><span>或者 / Or</span></div>
      <button className="echo-auth-guest" type="button" disabled={pending} onClick={onGuest}>访客体验 · Guest</button>
    </section>
  </main>;
}

function AccountEntry({ onSignOut }: { onSignOut: () => void }) {
  const session = useSyncExternalStore(subscribeSession, getSessionSnapshot, getSessionSnapshot);
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  if (!session.identity) return <div className="echo-account"><button className="echo-account-trigger echo-account-guest" type="button" onClick={onSignOut}><LogIn size={17}/><span>登录同步 · Sign in to sync</span></button></div>;
  const syncLabel = session.syncState === "syncing" ? "同步中…" : session.syncState === "pending" ? "待同步" : "已同步";
  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(""); setError("");
    if (newPassword.length < 8 || newPassword.length > 64) { setError("新密码需为 8–64 位。"); return; }
    if (newPassword !== confirmPassword) { setError("两次输入的新密码不一致。"); return; }
    setPending(true);
    try { await apiRequest("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }); setCurrentPassword(""); setNewPassword(""); setConfirmPassword(""); setMessage("密码已更新，其他设备已退出登录。 Password updated."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "修改密码失败。"); }
    finally { setPending(false); }
  }
  async function logout() {
    setPending(true);
    try { await apiRequest("/api/auth/logout", { method: "POST" }); }
    catch { /* Local state still needs to leave the private app. */ }
    finally { signOutLocal(); setOpen(false); onSignOut(); setPending(false); }
  }
  return <div className="echo-account">
    <button className="echo-account-trigger" type="button" aria-expanded={open} onClick={() => { setOpen(value => !value); setMessage(""); setError(""); }}><span className="echo-account-avatar"><UserRound size={15}/></span><span>{session.identity.username}</span><span className="echo-account-sync">· {syncLabel}</span></button>
    {open && <section className="echo-account-panel" role="dialog" aria-label="账号设置">
      <div className="row spread"><div><h2>账号 Account</h2><p>{session.identity.username} · {syncLabel}</p></div><button className="icon" type="button" aria-label="关闭账号面板" onClick={() => setOpen(false)}><X size={18}/></button></div>
      <form onSubmit={changePassword}><label>当前密码 <input required type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></label><label>新密码 <input required type="password" autoComplete="new-password" minLength={8} maxLength={64} value={newPassword} onChange={event => setNewPassword(event.target.value)} /></label><label>确认新密码 <input required type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></label><p className="echo-auth-help">8–64 位 · New password must be 8–64 characters.</p>{error && <div className="echo-auth-error" role="alert">{error}</div>}{message && <div className="echo-auth-success" role="status"><Check size={15}/> {message}</div>}<button className="echo-auth-submit" type="submit" disabled={pending}><KeyRound size={16}/> {pending ? "更新中…" : "修改密码 · Change password"}</button></form>
      <div className="echo-account-actions"><button type="button" disabled={pending} onClick={() => setOpen(false)}>返回 Return</button><button type="button" disabled={pending} onClick={logout}><LogOut size={15}/> 退出登录</button></div>
    </section>}
  </div>;
}

export function AuthGate() {
  const [mode, setMode] = useState<GateMode>("checking");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    apiRequest("/api/auth/me", { method: "GET" }).then(async result => {
      if (!active || !result.username) return;
      try { await signIn(result.username); if (active) setMode("app"); }
      catch (cause) { if (active) { setError(cause instanceof Error ? cause.message : "同步失败，请重试。"); setMode("auth"); } }
    }).catch(() => { if (active) setMode("auth"); });
    return () => { active = false; };
  }, []);
  if (mode === "checking") return <><style>{authStyles}</style><Loading/></>;
  if (mode === "auth") return <AuthForm onGuest={() => { activateGuest(); setError(""); setMode("app"); }} onSignedIn={async username => { await signIn(username); setMode("app"); }}/ >;
  return <><style>{authStyles}</style><AccountEntry onSignOut={() => { setError(""); setMode("auth"); }}/><App/>{error && <div role="alert">{error}</div>}</>;
}
