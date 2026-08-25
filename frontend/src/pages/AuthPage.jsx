import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { normalizeApiError } from "../api/errors.js";
import { Button, Field, Input } from "../components/ui.jsx";

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (isLogin) {
        await login({ email: form.email, password: form.password });
        navigate(location.state?.from || "/workspaces", { replace: true });
      } else {
        await register(form);
        navigate("/login", { replace: true, state: { registered: true } });
      }
    } catch (requestError) {
      setError(normalizeApiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-500 font-black">RO</span><span className="text-lg font-bold">ResOps Workspace</span></div>
        <div className="max-w-xl">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-indigo-300">Deterministic operations</p>
          <h1 className="mt-4 text-5xl font-black leading-tight tracking-tight">Move projects forward with evidence, not guesswork.</h1>
          <p className="mt-6 text-lg leading-8 text-slate-300">Plan work, resolve dependencies, balance capacity, protect milestones, and surface operational risks in one workspace.</p>
        </div>
        <p className="text-sm text-slate-500">Project management with explainable decision support.</p>
      </section>
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><span className="inline-grid h-10 w-10 place-items-center rounded-xl bg-slate-950 font-black text-white">RO</span></div>
          <p className="text-sm font-bold uppercase tracking-wider text-brand-600">{isLogin ? "Welcome back" : "Create your account"}</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950">{isLogin ? "Sign in to your workspace" : "Start managing operations"}</h2>
          <p className="mt-2 text-sm text-slate-500">{isLogin ? "Use your account credentials to continue." : "Passwords require upper and lowercase letters, a number, and a symbol."}</p>
          {location.state?.registered && isLogin && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Registration complete. You can sign in now.</div>}
          {error && <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error.message}</div>}
          <form className="mt-7 space-y-5" onSubmit={submit}>
            {!isLogin && <Field label="Full name" required error={error?.fieldErrors.name}><Input name="name" value={form.name} onChange={change} minLength={3} maxLength={50} required autoComplete="name" /></Field>}
            <Field label="Email address" required error={error?.fieldErrors.email}><Input name="email" type="email" value={form.email} onChange={change} required autoComplete="email" /></Field>
            <Field label="Password" required error={error?.fieldErrors.password}><Input name="password" type="password" value={form.password} onChange={change} required minLength={isLogin ? 1 : 8} maxLength={100} autoComplete={isLogin ? "current-password" : "new-password"} /></Field>
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}</Button>
          </form>
          <p className="mt-6 text-center text-sm text-slate-500">{isLogin ? "New to ResOps?" : "Already have an account?"} <Link className="font-bold text-brand-600 hover:text-brand-700" to={isLogin ? "/register" : "/login"}>{isLogin ? "Create an account" : "Sign in"}</Link></p>
        </div>
      </main>
    </div>
  );
}
