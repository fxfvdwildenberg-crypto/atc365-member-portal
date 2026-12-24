import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

const ATC365_LOGO = "/1_20261220_154729_0000.png";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="auth-page min-h-screen w-full px-4 py-8 sm:px-6 sm:py-12">
      <section className="auth-card mx-auto w-full max-w-md rounded-xl bg-white px-6 py-8 shadow-2xl sm:px-10 sm:py-10">
        <header className="auth-header">
          <Link to="/" className="auth-brand" aria-label="ATC365 home">
            <img className="auth-logo" src={ATC365_LOGO} alt="ATC365 logo" />
          </Link>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
        </header>
        <div className="auth-content">{children}</div>
        <footer className="auth-footer">
          <span>© ATC365 2026, all rights reserved.</span>
          <span aria-hidden="true">·</span>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms-of-use">Terms of Use</Link>
        </footer>
      </section>
    </main>
  );
}
