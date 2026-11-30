import Hero from './Hero'
import Pipeline from './Pipeline'
import Blip from './Blip'
import Simulator from './Simulator'
import RiskMap from './RiskMap'
import Bom from './Bom'
import Impact from './Impact'
import Footer from './Footer'

export default function Portal({ onOpenCommand }) {
  return (
    <div className="mx-auto max-w-6xl">
      <Hero onOpenCommand={onOpenCommand} />
      <Pipeline />
      <Blip />
      <Simulator />
      <RiskMap />
      <Bom />
      <Impact onOpenCommand={onOpenCommand} />
      <Footer onOpenCommand={onOpenCommand} />
    </div>
  )
}
