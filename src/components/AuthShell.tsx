import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="auth-page min-h-screen w-full px-4 py-8 sm:px-6 sm:py-12">
      <section className="auth-card mx-auto w-full max-w-5xl rounded-xl bg-white px-6 py-8 shadow-2xl sm:px-10 sm:py-10 lg:px-14">
        <header className="auth-header">
          <Link to="/" className="auth-brand" aria-label="ATC365 home">
            <span className="auth-brand-mark">ATC<span>365</span></span>
            <span className="auth-brand-tagline">AVIATION · TRAINING · COMMUNITY</span>
          </Link>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
        </header>
        <div className="auth-divider" />
        <div className="auth-content">{children}</div>
        <footer className="auth-footer">
          <Link to="/login">Log in</Link>
          <span aria-hidden="true">|</span>
          <Link to="/">Create an account</Link>
          <span aria-hidden="true">|</span>
          <span>ATC365 Member Portal</span>
        </footer>
      </section>
    </main>
  );
}
