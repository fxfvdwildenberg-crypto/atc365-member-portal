import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "ATC365 — The Aviation Network" },
      { name: "description", content: "Join ATC365 pilots and air traffic controllers in PTFS." },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main atc365-home">
      <section className="atc365-vatsim-hero">
        <img
          className="atc365-vatsim-hero-image"
          src="/1_20261220_154729_0000.png"
          alt="Aircraft flying above the clouds"
        />
        <div className="atc365-vatsim-hero-shade" />
        <div className="atc365-vatsim-hero-content">
          <div className="atc365-vatsim-kicker">ATC365 · THE FLIGHT SIMULATION NETWORK</div>
          <h1>Experience aviation<br />together.</h1>
          <p>Take to the skies or guide aircraft safely to their destination. Join the ATC365 community in PTFS.</p>
          <div className="atc365-vatsim-hero-actions">
            <Link to="/pilot-dashboard" className="atc365-vatsim-button atc365-vatsim-button-primary">Start flying</Link>
            <Link to="/atc-page" className="atc365-vatsim-button atc365-vatsim-button-outline">Become an ATC</Link>
          </div>
        </div>
        <div className="atc365-vatsim-hero-mark">
          <img src="/atc365-logo.svg" alt="ATC365" />
        </div>
      </section>

      <section className="atc365-vatsim-intro">
        <div className="atc365-vatsim-section-kicker">WELCOME TO ATC365</div>
        <h2>One community. Two sides of aviation.</h2>
        <p>Whether you are in the cockpit or on the controller's frequency, ATC365 gives you the tools and community to make every session count.</p>
      </section>

      <section className="atc365-vatsim-paths" aria-label="Explore ATC365">
        <Link to="/pilot-dashboard" className="atc365-vatsim-path">
          <div className="atc365-vatsim-path-number">01 / PILOTS</div>
          <h3>Take the controls</h3>
          <p>Prepare your flights with charts, flight plans and aviation documents.</p>
          <span>Explore pilot resources <b>→</b></span>
        </Link>
        <Link to="/atc-page" className="atc365-vatsim-path">
          <div className="atc365-vatsim-path-number">02 / CONTROLLERS</div>
          <h3>Guide the traffic</h3>
          <p>Develop your ATC skills and help keep the virtual skies organised.</p>
          <span>Open the ATC page <b>→</b></span>
        </Link>
        <Link to="/exams" className="atc365-vatsim-path">
          <div className="atc365-vatsim-path-number">03 / TRAINING</div>
          <h3>Build your knowledge</h3>
          <p>Learn the procedures and complete your pilot and controller exams.</p>
          <span>View exams <b>→</b></span>
        </Link>
      </section>

      <section className="atc365-vatsim-steps">
        <div className="atc365-vatsim-steps-copy">
          <div className="atc365-vatsim-section-kicker">GET STARTED</div>
          <h2>Your next session starts here.</h2>
          <p>Getting involved with ATC365 is simple. Choose your role, prepare with the available resources and join the community.</p>
        </div>
        <div className="atc365-vatsim-step-list">
          <div className="atc365-vatsim-step"><span>1</span><div><strong>Choose your path</strong><small>Fly as a pilot or develop as an air traffic controller.</small></div></div>
          <div className="atc365-vatsim-step"><span>2</span><div><strong>Prepare and learn</strong><small>Use the charts, documents and training resources.</small></div></div>
          <div className="atc365-vatsim-step"><span>3</span><div><strong>Join the operation</strong><small>Take part in the ATC365 community and its sessions.</small></div></div>
        </div>
      </section>

      <section className="atc365-vatsim-bottom">
        <div>
          <div className="atc365-vatsim-section-kicker">READY FOR DEPARTURE?</div>
          <h2>Make your next flight count.</h2>
        </div>
        <Link to="/pilot-dashboard" className="atc365-vatsim-button atc365-vatsim-button-primary">Open member dashboard</Link>
      </section>
    </main>
  );
}
