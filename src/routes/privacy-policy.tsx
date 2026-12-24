import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({ meta: [{ title: "Privacy Policy — ATC365" }, { name: "description", content: "How ATC365 collects, uses and protects personal data." }] }),
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  return (
    <main className="legal-main">
      <div className="legal-back"><Link to="/">← ATC365 home</Link></div>
      <article className="legal-card">
        <p className="legal-eyebrow">ATC365 · Legal</p>
        <h1>Privacy Policy</h1>
        <p className="legal-updated">Last updated: 24 December 2026</p>
        <p>This Privacy Policy explains how ATC365 (“ATC365”, “we”, “us”) handles personal data when you use https://atc365.vercel.app and related ATC365 community services. ATC365 is a community project and is not an official service of VATSIM, IVAO, Discord or Roblox.</p>

        <h2>1. Who is responsible for your data?</h2>
        <p>ATC365 is operated by its administration. For privacy questions or requests, contact the ATC365 administration through the official ATC365 Discord server. Please do not send passwords, authentication codes or other secrets in a support request.</p>

        <h2>2. Data we may collect</h2>
        <ul>
          <li><strong>Account and identity data:</strong> Discord account identifier, username and, where provided by Discord, profile name and avatar; ATC365 member ID and account identifiers.</li>
          <li><strong>Profile data:</strong> display name, biography, Roblox username and profile/avatar information you choose to provide.</li>
          <li><strong>Verification data:</strong> Roblox verification status and username; VATSIM or IVAO account identifiers (such as CID), usernames, ratings and verification timestamps when you choose to connect those services.</li>
          <li><strong>Training and activity data:</strong> exam attempts, results, badges, and related member statistics.</li>
          <li><strong>Technical data:</strong> information needed to operate, secure and troubleshoot the website, such as session/authentication data, request details and error logs. The hosting or service providers may also process technical data.</li>
        </ul>
        <p>We do not ask for or need your Discord, Roblox, VATSIM or IVAO password. Authentication with those services takes place through their own sign-in or verification flows.</p>

        <h2>3. Why we use data</h2>
        <ul>
          <li>To create and manage ATC365 accounts and member profiles.</li>
          <li>To provide exams, training features, badges and member statistics.</li>
          <li>To verify optional linked accounts and relevant ratings, and apply the corresponding ATC365 eligibility rules.</li>
          <li>To protect the service, prevent abuse, investigate technical problems and enforce our Terms of Use.</li>
          <li>To respond to support requests and communicate important service information.</li>
        </ul>

        <h2>4. Legal bases (EEA/UK users)</h2>
        <p>Where data protection law requires a legal basis, ATC365 relies, as applicable, on performing the service you request, legitimate interests in operating and securing the community, consent for optional account connections or other optional processing, and compliance with legal obligations. You can disconnect an optional linked account where the relevant feature allows it; this does not automatically erase historical records already required for security or administration.</p>

        <h2>5. Services that help operate ATC365</h2>
        <p>ATC365 uses third-party services to provide features. These may include Supabase for database and authentication infrastructure, Vercel for hosting, Discord for sign-in, and Roblox, VATSIM or IVAO when you use their linking or verification features. Those providers process data under their own terms and privacy notices. Data may be processed in countries outside your own, subject to the safeguards and arrangements provided by the relevant service provider.</p>
        <p>ATC365 does not sell personal data. We do not disclose account information publicly unless you choose to publish profile information or a feature clearly makes that information visible. We may share limited information with service providers, or where reasonably necessary for security, legal compliance or handling serious misuse.</p>

        <h2>6. Retention and deletion</h2>
        <p>We keep information for as long as it is needed to provide the service, maintain account and exam records, protect the community, resolve disputes or meet legal requirements. Retention periods may differ by data type. You may request access, correction or deletion by contacting the ATC365 administration. Some information may need to be retained for a limited period where there is a valid operational, security or legal reason.</p>

        <h2>7. Your privacy rights</h2>
        <p>Depending on where you live, you may have rights to access, correct, delete or restrict the use of your personal data, object to certain processing, receive a copy of data you provided, or withdraw consent where processing is based on consent. You may also have the right to complain to your local data protection authority. Contact the ATC365 administration through the official ATC365 Discord server to make a request.</p>

        <h2>8. Children and young users</h2>
        <p>ATC365 is an online community. You must meet the minimum age requirements of ATC365 and each third-party service you use. If you are not legally able to agree to these terms or provide consent in your country, involve a parent or legal guardian where required. We do not knowingly ask children to provide more personal data than is needed to use the service.</p>

        <h2>9. Security</h2>
        <p>We use reasonable technical and organisational measures intended to protect information. No website or online transmission can be guaranteed completely secure. Keep your third-party accounts secure and never share passwords, OAuth codes or private credentials with ATC365 staff.</p>

        <h2>10. Changes and contact</h2>
        <p>We may update this Policy when the service or applicable requirements change. The latest version will be published on this page with its updated date. For privacy questions or requests, contact the ATC365 administration through the official ATC365 Discord server.</p>
      </article>
    </main>
  );
}
