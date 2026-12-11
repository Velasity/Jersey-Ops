import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";

const pages: Record<string, { title: string; eyebrow: string; body: string }> = {
  about: {
    title: "Built for teams that take their kit seriously",
    eyebrow: "About Jersey Ops",
    body: "Jersey Ops brings ordering, design approvals, payment verification, and production tracking into one dependable workflow.",
  },
  "custom-jerseys": {
    title: "Custom jerseys for every team",
    eyebrow: "Custom Jerseys",
    body: "Configure team names, player rosters, sizes, colors, printing, and delivery preferences through a guided order process.",
  },
  "how-it-works": {
    title: "From concept to completed kit",
    eyebrow: "How It Works",
    body: "Submit your order, approve the quotation and mockup, verify the deposit, and follow the approved design through production.",
  },
  sports: {
    title: "One platform for every sport",
    eyebrow: "Sports Categories",
    body: "Organize football, basketball, baseball, soccer, volleyball, esports, and custom team apparel orders.",
  },
  contact: {
    title: "Talk to the Jersey Ops team",
    eyebrow: "Contact",
    body: "Use the in-platform order conversation once your account is active for the fastest, most organized support.",
  },
};

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export default async function PublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = pages[slug];
  if (!page) notFound();

  if (slug === "how-it-works") {
    const steps = [
      {
        number: "01",
        title: "Mockup & Design",
        subtitle: "Your Vision Starts Here.",
        intro: "Every great jersey begins with an idea. Start by creating your order through Jersey Ops. Share your team information, jersey specifications, preferred colors, design references, and player roster.",
        details: [
          "Describe logos, colors, and design references in your order conversation.",
          "Add player names, jersey numbers, and individual sizes to the roster.",
          "Review the digital jersey mockup prepared by the design team.",
          "Request revisions and approve the final design.",
        ],
        close: "Your approval matters. Production will only proceed using your approved design.",
      },
      {
        number: "02",
        title: "Printing",
        subtitle: "Turning Approved Designs Into Reality.",
        intro: "Once your quote and mockup are approved and your initial payment is verified, your order becomes eligible for printing. Your approved artwork enters the printing process, where your team's colors, graphics, logos, names, and numbers begin taking shape.",
        details: [
          "A verified 50% deposit of the approved order total is required before printing can begin.",
          "Pay through a configured third-party option: Zelle, Venmo, GCash, or Maya.",
          "Submit your payment confirmation through your customer dashboard for admin verification.",
        ],
        close: "Printing will not begin until the quote, design, and deposit requirements are complete.",
      },
      {
        number: "03",
        title: "Pressing",
        subtitle: "Bringing the Design to Life.",
        intro: "Your printed materials move into the pressing stage. During this process, printed graphics are transferred and secured onto the designated materials according to the approved design and production specifications.",
        details: ["Your order status is updated as it progresses through this stage."],
      },
      {
        number: "04",
        title: "Cutting",
        subtitle: "Precision in Every Piece.",
        intro: "Once pressing is complete, materials move into cutting. Each jersey component is prepared according to the required measurements, sizes, and production specifications.",
        details: ["Every piece is prepared before assembly."],
        close: "Accuracy matters. Every piece must be properly prepared before assembly.",
      },
      {
        number: "05",
        title: "Sewing & Assembly",
        subtitle: "Every Detail Comes Together.",
        intro: "This is where individual jersey components become finished apparel. The production team assembles the materials through the sewing process, bringing together the design, structure, and individual components of your custom jerseys.",
        details: ["Your order continues to be monitored as it moves toward completion."],
      },
      {
        number: "06",
        title: "Quality Check",
        subtitle: "Because Every Detail Counts.",
        intro: "Before your order is packaged, it goes through a quality inspection. The quality control process checks important details, including:",
        details: [
          "Correct player names, jersey numbers, and sizes.",
          "Accurate colors and design.",
          "Printing quality, stitching, and assembly.",
          "Overall product appearance.",
        ],
        close: "If an issue is identified, affected items may be corrected or reworked before another inspection. Finished jerseys are checked against the approved specifications.",
      },
      {
        number: "07",
        title: "Packaging & Delivery",
        subtitle: "Finished, Checked, and Ready for You.",
        intro: "Your jerseys have completed production and passed quality inspection. Once your remaining balance has been fully paid and verified, your order becomes eligible for packaging and fulfillment.",
        details: [
          "Choose customer pickup or delivery, as confirmed for your order.",
          "Receive an update when your order is ready.",
          "Full payment must be verified before packaging and fulfillment are released.",
        ],
      },
    ];
    const customerFeatures = [
      "Live production status updates.",
      "Mockup previews and approvals.",
      "Payment history and outstanding balances.",
      "Order-specific messaging.",
      "Target dates when provided by the production team.",
      "Pickup or delivery information.",
      "Previous order records.",
    ];

    return (
      <main className="min-h-screen bg-slate-950 text-white">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <BrandLogo inverted />
          <Link href="/login" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-bold">Sign in</Link>
        </nav>
        <header className="mx-auto max-w-5xl px-6 pb-14 pt-12 sm:pt-20">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">How It Works</p>
          <h1 className="mt-5 max-w-4xl text-4xl font-black leading-tight sm:text-6xl">From Your Vision to Your Team&apos;s Identity.</h1>
          <div className="mt-8 max-w-3xl space-y-4 text-lg leading-8 text-slate-300">
            <p>Creating custom jerseys should be exciting, not complicated.</p>
            <p>With Jersey Ops, the entire process is organized into a simple, transparent workflow. From your initial design request to final delivery, you can follow every stage, approve your designs, manage payments, and receive production updates - all in one place.</p>
            <p>No endless follow-ups. No guessing what&apos;s happening. Just a clearer way to bring your custom jerseys to life.</p>
          </div>
        </header>

        <section className="border-y border-white/10 bg-white/[0.03]">
          <div className="mx-auto max-w-5xl px-6 py-14">
            <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">Your order. Seven stages. One platform.</p>
            <h2 className="mt-3 text-3xl font-black sm:text-4xl">A clear path from idea to fulfillment.</h2>
            <div className="mt-8 space-y-4">
              {steps.map((step) => (
                <article key={step.number} className="rounded-2xl border border-white/10 bg-slate-950/70 p-5 sm:p-7">
                  <p className="text-sm font-black text-orange-400">STEP {step.number}</p>
                  <h3 className="mt-2 text-2xl font-black">{step.title}</h3>
                  <h4 className="mt-1 text-lg font-bold text-slate-200">{step.subtitle}</h4>
                  <p className="mt-4 leading-7 text-slate-300">{step.intro}</p>
                  {step.number === "01" && <p className="mt-4 font-bold text-white">You&apos;ll be able to:</p>}
                  {step.number === "02" && <p className="mt-4 font-black text-orange-300">PAYMENT REQUIREMENT: 50% DOWN PAYMENT</p>}
                  {step.number === "07" && <p className="mt-4 font-black text-orange-300">FINAL PAYMENT REQUIREMENT: 100%</p>}
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
                    {step.details.map((detail) => <li key={detail} className="flex gap-2"><span className="text-orange-400">•</span><span>{detail}</span></li>)}
                  </ul>
                  {step.close && <p className="mt-4 font-semibold text-slate-200">{step.close}</p>}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-5xl gap-8 px-6 py-14 md:grid-cols-2">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">Simple. Transparent. Organized.</p>
            <h2 className="mt-3 text-3xl font-black">How Payments Work</h2>
            <p className="mt-3 text-slate-300">Payment requirements are based on your approved quote. All submitted payment confirmations are subject to admin verification.</p>
            <div className="mt-5 space-y-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <h3 className="font-black">50% Initial Deposit</h3>
                <p className="mt-1 text-sm leading-6 text-slate-300">A 50% deposit is required after quote and mockup approval and before printing begins.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <h3 className="font-black">Remaining Balance</h3>
                <p className="mt-1 text-sm leading-6 text-slate-300">After the deposit is verified, the remaining balance can be submitted during production.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <h3 className="font-black">100% Before Fulfillment</h3>
                <p className="mt-1 text-sm leading-6 text-slate-300">Full payment must be verified before packaging, pickup, or delivery can proceed.</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-orange-400/20 bg-orange-400/[0.07] p-6">
            <h2 className="text-2xl font-black">Your Order, Always Within Reach.</h2>
            <h3 className="mt-2 text-lg font-bold text-slate-200">Stay Connected Through Every Stage.</h3>
            <p className="mt-3 text-sm leading-6 text-slate-300">Your customer dashboard keeps your order details, communication, and progress together.</p>
            <ul className="mt-4 space-y-2 text-sm leading-6 text-slate-300">
              {customerFeatures.map((feature) => <li key={feature} className="flex gap-2"><span className="text-orange-400">•</span><span>{feature}</span></li>)}
            </ul>
            <p className="mt-4 text-sm leading-6 text-slate-300">In-app notifications let you know when your order moves to another production stage.</p>
          </div>
        </section>

        <footer className="border-t border-white/10">
          <div className="mx-auto max-w-5xl px-6 py-14 text-center">
            <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">Ready to bring your design to life?</p>
            <h2 className="mt-3 text-3xl font-black">Your team deserves jerseys that represent who they are.</h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-300">Start your custom order today and experience a more organized way to manage your jersey production.</p>
            <p className="mt-5 font-bold">Your design. Your team. Your identity.</p>
            <p className="mt-6 text-sm font-black uppercase tracking-[0.2em] text-orange-400">Jersey Ops</p>
            <p className="mt-2 text-xl font-black">Design. Produce. Deliver.</p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
              <Link href="/register" className="rounded-lg bg-orange-500 px-6 py-3.5 font-black">Create your order</Link>
              <Link href="/login" className="font-bold text-slate-200 underline underline-offset-4">Already have an account? Log in to track your order.</Link>
            </div>
          </div>
        </footer>
      </main>
    );
  }

  if (slug === "about") {
    const stages = [
      ["01", "Mockup & Design", "Every great jersey starts with an idea. Designs are uploaded, reviewed, and approved before production begins."],
      ["02", "Printing", "Approved designs move into printing once the required initial payment has been verified."],
      ["03", "Pressing", "Printed materials move through the pressing process with production progress recorded along the way."],
      ["04", "Cutting", "Materials are prepared and cut according to the approved specifications."],
      ["05", "Sewing", "Individual jersey components come together through the sewing and assembly process."],
      ["06", "Quality Check", "Every order goes through an inspection process to help ensure the finished products meet the required specifications."],
      ["07", "Packaging & Delivery", "Once production is complete, quality checks are passed, and full payment is verified, orders are prepared for pickup or delivery."],
    ];
    const customerBenefits = [
      "Monitor production progress through a visual order tracker.",
      "Review and approve jersey mockups.",
      "Request design revisions.",
      "View payment requirements and outstanding balances.",
      "Submit payment confirmations securely.",
      "Receive updates as production progresses.",
      "Communicate directly through their order dashboard.",
      "Access their previous orders and specifications.",
    ];

    return (
      <main className="min-h-screen bg-slate-950 text-white">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <BrandLogo inverted />
          <Link href="/login" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-bold">Sign in</Link>
        </nav>
        <header className="mx-auto max-w-5xl px-6 pb-16 pt-12 sm:pt-20">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">About Jersey Ops</p>
          <h1 className="mt-5 max-w-4xl text-4xl font-black leading-tight sm:text-6xl">Bringing Every Jersey Order Into Motion.</h1>
          <div className="mt-8 max-w-3xl space-y-4 text-lg leading-8 text-slate-300">
            <p>Custom apparel production involves more than just designing and manufacturing jerseys. It takes coordination, precision, communication, and attention to detail at every stage.</p>
            <p>That&apos;s why we built <strong className="text-white">Jersey Ops</strong>.</p>
            <p>Jersey Ops is a centralized custom apparel operations platform designed to simplify the entire jersey production experience - from the first design concept to the final delivery.</p>
            <p>We bring customers, designers, administrators, and production teams together in one organized digital workspace, making every order easier to manage, every production stage easier to follow, and every update easier to access.</p>
          </div>
        </header>

        <section className="border-y border-white/10 bg-white/[0.03]">
          <div className="mx-auto grid max-w-5xl gap-5 px-6 py-12 md:grid-cols-[1fr_2fr] md:gap-12">
            <h2 className="text-2xl font-black">Our Mission</h2>
            <div className="space-y-4 text-slate-300">
              <p className="text-xl font-bold text-white">To make custom apparel production smarter, more transparent, and more efficient.</p>
              <p>We believe customers deserve more than occasional updates and unanswered messages. They deserve a clear view of their orders, confidence in their production progress, and a reliable way to stay connected throughout the process.</p>
              <p>Through technology and streamlined operations, we&apos;re making that possible.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 py-16">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">Every order has a journey</p>
          <h2 className="mt-3 text-3xl font-black sm:text-4xl">More Than Order Tracking. A Complete Production Experience.</h2>
          <p className="mt-4 max-w-3xl text-slate-300">Every custom jersey has a journey. Jersey Ops makes that journey visible. Our platform organizes the entire production lifecycle into clearly defined stages:</p>
          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {stages.map(([number, title, description]) => (
              <article key={number} className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
                <p className="text-sm font-black text-orange-400">{number}</p>
                <h3 className="mt-2 text-lg font-black">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300">{description}</p>
              </article>
            ))}
          </div>
          <p className="mt-6 font-semibold text-slate-200">Every stage has a purpose. Every update matters.</p>
        </section>

        <section className="border-y border-white/10 bg-white/[0.03]">
          <div className="mx-auto grid max-w-5xl gap-8 px-6 py-14 md:grid-cols-2">
            <div>
              <h2 className="text-2xl font-black">Built Around Transparency</h2>
              <p className="mt-3 text-slate-300">We believe customers should never have to wonder what&apos;s happening with their orders.</p>
              <p className="mt-4 font-bold text-white">With Jersey Ops, customers can:</p>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
                {customerBenefits.map((benefit) => <li key={benefit} className="flex gap-2"><span className="text-orange-400">•</span><span>{benefit}</span></li>)}
              </ul>
              <p className="mt-4 text-slate-300">Everything is organized in one place, giving customers greater visibility and businesses greater control.</p>
            </div>
            <div>
              <h2 className="text-2xl font-black">Our Commitment to Quality</h2>
              <div className="mt-3 space-y-3 text-slate-300">
                <p>We understand that custom jerseys represent more than apparel.</p>
                <p>They represent teams, organizations, schools, clubs, businesses, and communities.</p>
                <p>A player&apos;s name, a team&apos;s identity, a sponsor&apos;s logo, and every design detail matter.</p>
                <p>That&apos;s why Jersey Ops emphasizes organized production, approved designs, documented workflow updates, and quality control at every important stage.</p>
                <p>Our goal is to help make every order a smoother and more dependable experience.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-5xl gap-8 px-6 py-14 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-black">Technology Meets Teamwork</h2>
            <div className="mt-3 space-y-3 text-slate-300">
              <p>Behind every successful order is a coordinated team.</p>
              <p>Jersey Ops connects administrators, designers, and production staff through a shared operational system.</p>
              <p>Instead of scattered conversations, disconnected updates, and manually tracked orders, our platform provides a centralized workspace where teams can collaborate, manage responsibilities, and keep production moving.</p>
              <p>We believe better organization leads to better customer experiences.</p>
            </div>
          </div>
          <div className="rounded-2xl border border-orange-400/20 bg-orange-400/[0.07] p-6">
            <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">Our Vision</p>
            <h2 className="mt-3 text-2xl font-black">To become a smarter way for custom apparel businesses to operate.</h2>
            <p className="mt-4 leading-7 text-slate-300">We&apos;re building Jersey Ops with a vision of making custom sportswear production more accessible, organized, and technology-driven.</p>
            <p className="mt-3 leading-7 text-slate-300">As we grow, our goal is to continue introducing tools that help businesses manage orders, streamline production, strengthen customer relationships, and deliver with confidence.</p>
          </div>
        </section>

        <footer className="border-t border-white/10">
          <div className="mx-auto max-w-5xl px-6 py-14 text-center">
            <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">Jersey Ops</p>
            <h2 className="mt-3 text-3xl font-black">Design. Produce. Deliver.</h2>
            <p className="mt-2 text-slate-300">One platform. Every order. Every stage. Every detail.</p>
            <p className="mt-6 font-semibold">Welcome to a better way of managing custom jersey production.</p>
            <Link href="/register" className="mt-7 inline-block rounded-lg bg-orange-500 px-6 py-3.5 font-black">Get started</Link>
          </div>
        </footer>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <BrandLogo inverted />
        <Link href="/login" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-bold">Sign in</Link>
      </nav>
      <section className="mx-auto max-w-5xl px-6 py-24">
        <p className="text-sm font-black uppercase tracking-[0.2em] text-orange-400">{page.eyebrow}</p>
        <h1 className="mt-5 max-w-3xl text-5xl font-black leading-tight">{page.title}</h1>
        <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">{page.body}</p>
        <Link href="/register" className="mt-9 inline-block rounded-lg bg-orange-500 px-6 py-3.5 font-black">Get started</Link>
      </section>
    </main>
  );
}
