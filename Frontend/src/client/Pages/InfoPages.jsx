import PropTypes from "prop-types";
import { motion } from "framer-motion";
import Footer from "../components/Footer";
import { APP_NAME, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_DISPLAY, SUPPORT_ADDRESS } from "../../config/app";

const UPDATED = "December 2026";

const Page = ({ title, subtitle, children }) => (
  <div className="min-h-screen bg-dark-950 flex flex-col">
    <main className="flex-1 container mx-auto max-w-3xl px-4 py-12">
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-4xl font-bold text-white mb-2">{title}</h1>
        {subtitle && <p className="text-gray-400 mb-8">{subtitle}</p>}
        <div className="space-y-6 text-gray-300 leading-relaxed">{children}</div>
      </motion.div>
    </main>
    <Footer />
  </div>
);
Page.propTypes = { title: PropTypes.string, subtitle: PropTypes.string, children: PropTypes.node };

const Section = ({ title, children }) => (
  <section>
    <h2 className="text-xl font-semibold text-blue-300 mb-2">{title}</h2>
    {children}
  </section>
);
Section.propTypes = { title: PropTypes.string, children: PropTypes.node };

const List = ({ items }) => (
  <ul className="list-disc pl-6 space-y-1">
    {items.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);
List.propTypes = { items: PropTypes.arrayOf(PropTypes.string) };

export const Contact = () => (
  <Page title="Contact Us" subtitle="Questions, problems with a booking, or want to list your arena? Get in touch.">
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="modern-card">
        <p className="text-white font-semibold mb-1">Address</p>
        <p className="text-sm">{SUPPORT_ADDRESS[0]}<br />{SUPPORT_ADDRESS[1]}</p>
      </div>
      <div className="modern-card">
        <p className="text-white font-semibold mb-1">Phone</p>
        <a className="text-sm hover:text-green-400" href={`tel:+977${SUPPORT_PHONE}`}>{SUPPORT_PHONE_DISPLAY}</a>
      </div>
      <div className="modern-card">
        <p className="text-white font-semibold mb-1">Email</p>
        <a className="text-sm break-all hover:text-purple-400" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
      </div>
    </div>
    <p className="text-sm text-gray-400">
      When you write about a booking, please include the arena name, date and time so we can help faster.
    </p>
  </Page>
);

export const Privacy = () => (
  <Page title="Privacy Policy" subtitle={`Last updated: ${UPDATED}`}>
    <Section title="What we collect">
      <List
        items={[
          "Account details: your name, email address, phone number, address and role (player or owner).",
          "Your password, which is stored only in scrambled (hashed) form – we cannot read it.",
          "Your activity: bookings, reviews, and the matches you post or ask to join.",
        ]}
      />
    </Section>
    <Section title="How we use it">
      <p>
        To run your account, make and manage bookings, show reviews, and help you find an opponent. We do not sell your
        data and we do not show advertisements.
      </p>
    </Section>
    <Section title="Who can see what">
      <List
        items={[
          "Arena owners can see the name, phone number and email of players who booked their arena, so they can reach you about your game.",
          "Arena owners must prove who they are. They upload an ID document and a document showing they run the arena; these are kept in private storage, shown only to our review team, and used only to verify the owner. The ID number is stored encrypted.",
          "An arena page shows the owner's contact details so players can reach them.",
          "When you post a match, other players see your first name, last initial and team name – not your phone or email.",
          "Your phone number and email are shared with the other team only after the host accepts a challenge.",
          "Reviews you write show your name.",
        ]}
      />
    </Section>
    <Section title="Cookies and storage">
      <p>
        We do not use advertising or tracking cookies. To keep you signed in, your browser stores a login token on your
        device; it is removed when you log out and expires automatically after a few days.
      </p>
    </Section>
    <Section title="Payments">
      <p>{APP_NAME} does not process payments or hold money. Any payment for a court, or between two teams, is arranged directly between the people involved.</p>
    </Section>
    <Section title="Your choices">
      <p>
        You can update your profile at any time. To have your account and data deleted, email{" "}
        <a className="text-blue-300 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </Section>
  </Page>
);

export const Terms = () => (
  <Page title="Terms of Service" subtitle={`Last updated: ${UPDATED}`}>
    <Section title="What the service is">
      <p>
        {APP_NAME} helps players find and book sports arenas and find opponents. Arenas are run by independent owners;
        a booking is an arrangement between you and the arena owner.
      </p>
    </Section>
    <Section title="Accounts">
      <p>Give accurate information and keep your password private. You are responsible for activity on your account.</p>
    </Section>
    <Section title="Bookings">
      <List
        items={[
          "Bookings are for one-hour slots shown as available at the time you book.",
          "You can cancel an upcoming booking from My Bookings before it starts.",
          "Court fees are paid to the arena as the owner requires; the app does not take payment.",
        ]}
      />
    </Section>
    <Section title="Finding opponents">
      <List
        items={[
          "Posting a match and accepting a challenge is an agreement between the two teams.",
          "The host chooses how the court fee is shared: split equally, host pays, or loser pays. The terms are shown before you challenge.",
          "After the game both teams report the result. The app only records what you agree; teams settle any amount directly with each other.",
          "Betting or gambling for money is not allowed on this service.",
        ]}
      />
    </Section>
    <Section title="Be fair">
      <p>Do not post false information, harass other users, or misuse other people&apos;s contact details. We may remove content or suspend accounts that break these rules.</p>
    </Section>
    <Section title="Liability">
      <p>
        Playing sport carries risk of injury and you take part at your own risk. {APP_NAME} is not responsible for the
        condition of an arena, for disputes between users, or for amounts teams owe each other.
      </p>
    </Section>
    <Section title="Contact">
      <p>
        Questions about these terms: <a className="text-blue-300 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </Section>
  </Page>
);
