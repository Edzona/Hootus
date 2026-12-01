import AccountStatus from './AccountStatus'
import Nav from './Nav'
import Hero from './Hero'
import Ticker from './Ticker'
import Feeds from './Feeds'
import Community from './Community'
import WhyHus from './WhyHus'
import HowItWorks from './HowItWorks'
import FinalCta from './FinalCta'
import Footer from './Footer'

export default function LandingPage() {
  return (
    <div className="grain relative min-h-screen overflow-x-clip">
      <AccountStatus />
      <Nav />
      <main>
        <Hero />
        <Ticker />
        <Feeds />
        <Community />
        <WhyHus />
        <HowItWorks />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
