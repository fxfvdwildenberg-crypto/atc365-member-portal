import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/terms-of-use")({
  head: () => ({ meta: [{ title: "Terms of Use — ATC365" }, { name: "description", content: "Terms and conditions for using ATC365." }] }),
  component: TermsOfUsePage,
});

function TermsOfUsePage() {
  return (
    <main className="legal-main">
      <div className="legal-back"><Link to="/">← ATC365 home</Link></div>
      <article className="legal-card">
        <p className="legal-eyebrow">ATC365 · Legal</p>
        <h1>Terms of Use</h1>
        <p className="legal-updated">Last updated: 24 December 2026</p>
        <p>These Terms of Use (“Terms”) apply when you access or use the ATC365 website at https://atc365.vercel.app and related ATC365 community features. By using the service, you agree to these Terms. If you do not agree, do not use ATC365.</p>

        <h2>1. About ATC365</h2>
        <p>ATC365 is a community project for flight simulation, pilot learning and simulated air traffic control, including features connected with the Roblox game Pilot Training Flight Simulator (PTFS). ATC365 is not an actual aviation authority, flight school, air navigation service provider or provider of real-world aviation training. ATC365 is independent and is not endorsed by or affiliated with VATSIM, IVAO, Discord, Roblox or the creators of PTFS.</p>

        <h2>2. Eligibility and your account</h2>
        <p>You must meet the minimum age requirements that apply to ATC365 and to any third-party service you use. You are responsible for ensuring that the information you provide is accurate, keeping your linked accounts secure and maintaining access to your account. Do not impersonate another person or link an account you do not own or have permission to use.</p>

        <h2>3. Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>Break applicable laws or violate the terms of third-party platforms.</li>
          <li>Harass, threaten, discriminate against, impersonate or deliberately disrupt other members.</li>
          <li>Cheat in exams, falsify ratings or verification information, exploit bugs, or manipulate member records.</li>
          <li>Attempt to access accounts, systems, data or staff tools without permission.</li>
          <li>Upload malicious code, interfere with website operation or use the service to spam or distribute harmful content.</li>
          <li>Misuse ATC365 branding or claim to represent ATC365 without authorisation.</li>
        </ul>

        <h2>4. Exams, ratings and training</h2>
        <p>Exams, ranks, badges and rating checks are community features and are intended for simulated activities only. Passing an ATC365 exam or having a linked VATSIM/IVAO rating does not grant a real-world aviation qualification, licence, endorsement or authority. ATC365 may change exam content, eligibility rules, exemptions and results when reasonably necessary to maintain the service.</p>

        <h2>5. Third-party account connections</h2>
        <p>You may choose to connect services such as Discord, Roblox, VATSIM or IVAO. Their sign-in, availability and data are controlled by those providers and are also subject to their own terms and privacy policies. You must only connect accounts that you own or are authorised to use. ATC365 may rely on information returned by a provider to verify an account or rating, but cannot guarantee the provider's availability or the accuracy of information outside ATC365's control.</p>

        <h2>6. User content</h2>
        <p>You remain responsible for content you submit, such as your display name and biography. You must have the rights and permissions needed to submit it. You allow ATC365 to host, display and use that content as needed to operate the features you choose to use. Do not post personal information about another person without permission.</p>

        <h2>7. Moderation and access restrictions</h2>
        <p>ATC365 may review reported misuse and may remove content, restrict features, suspend or terminate access where reasonably necessary to protect members, enforce these Terms, comply with law or maintain the service. Where appropriate, you may contact the ATC365 administration through the official ATC365 Discord server to ask for a review.</p>

        <h2>8. Availability and changes</h2>
        <p>ATC365 is provided on an “as available” basis. Features may change, be interrupted or be discontinued, including for maintenance, security or operational reasons. We will make reasonable efforts to keep the service functioning, but do not guarantee uninterrupted availability or that all data will always be accessible.</p>

        <h2>9. Disclaimers and liability</h2>
        <p>To the extent permitted by applicable law, ATC365 is provided without warranties that it will be error-free, uninterrupted or suitable for every purpose. Nothing on ATC365 should be used as instructions or authorisation for real-world flying or air traffic control. You must follow official training, regulations and instructions for any real-world aviation activity.</p>
        <p>Nothing in these Terms excludes or limits liability where it would be unlawful to do so, including liability that cannot be excluded under mandatory consumer protection law. To the extent permitted by law, ATC365 is not responsible for indirect losses arising from temporary unavailability, third-party services or use of community training content.</p>

        <h2>10. Privacy</h2>
        <p>Our handling of personal data is explained in the <Link to="/privacy-policy">Privacy Policy</Link>, which forms part of these Terms.</p>

        <h2>11. Changes to these Terms</h2>
        <p>We may update these Terms as ATC365 develops. The latest version will be published on this page with its updated date. Continued use after an update means you accept the revised Terms, to the extent permitted by applicable law.</p>

        <h2>12. Contact</h2>
        <p>For questions about these Terms, contact the ATC365 administration through the official ATC365 Discord server.</p>
      </article>
    </main>
  );
}
