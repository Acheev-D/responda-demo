import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight,
  Cpu,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  Stethoscope,
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Globe,
} from 'lucide-react'
import { PublicHeader } from '@/components/brand/PublicHeader'
import { SiteFooter } from '@/components/brand/SiteFooter'
import { SystemFlowDiagram } from '@/components/story/SystemFlowDiagram'
import { Button } from '@/components/ui/button'

const STACK_GROUPS = [
  {
    title: 'Frontend & Experience',
    badge: 'React 18 + Vite',
    icon: Globe,
    tone: 'bg-[#FFE5DA]/60 border-[#FF796D]/40',
    items: [
      'React 18 + TypeScript (strict mode) + Vite 6',
      'Tailwind CSS with Coral × Violet × Blue × Warm Ivory tokens',
      'Framer Motion (motion/react) respecting prefers-reduced-motion',
      'Leaflet + OpenStreetMap Overpass & Nominatim (Live Hospital Map)',
      'Recharts for private MindSpace mood trend visualization',
    ],
  },
  {
    title: 'Backend & Security',
    badge: 'FastAPI + SQLModel',
    icon: Lock,
    tone: 'bg-[#E6F4FC]/75 border-[#A8D8F0]',
    items: [
      'FastAPI async REST API + single-origin SPA serving',
      'SQLModel (SQLAlchemy 2.0) + SQLite with UUID primary keys',
      'HttpOnly JWT cookies + double-submit X-CSRF-Token middleware',
      'Argon2/bcrypt password hashing & sliding-window rate limiting',
      'SHA-256 hash-chained AuditLog & private UUID image streaming',
    ],
  },
  {
    title: 'AI & Quality Gate',
    badge: 'TorchXRayVision CPU',
    icon: Cpu,
    tone: 'bg-[#EAE6FD]/75 border-[#7765E8]/35',
    items: [
      'PyTorch CPU execution (model.eval() + torch.no_grad())',
      'DenseNet-121 (densenet121-res224-all, 18 pathology indicators)',
      'ResNetAE (101-elastic) fail-closed Out-of-Distribution detector',
      'OpenCV (HSV saturation, brightness, contrast, Laplacian blur)',
      'Pillow magic-byte validation & automatic EXIF metadata stripping',
    ],
  },
  {
    title: 'Clinical Rules & Deployment',
    badge: 'Docker + HF Spaces',
    icon: Database,
    tone: 'bg-[#FFF4E9] border-[#E8DDD4]',
    items: [
      'Deterministic rule-based priority engine (AI never lowers urgency)',
      'Pediatric (<18) automatic routing to MANUAL_REVIEW',
      'Strict Pydantic schema isolation (zero AI scores sent to patients)',
      'Multi-stage Dockerfile (non-root UID 1000, pre-baked weights)',
      '51 automated pytest security, AI pipeline & RBAC tests',
    ],
  },
]

export default function ArchitecturePage() {
  return (
    <div className="min-h-screen bg-[#FFF4E9] bg-paper-grain text-[#25213F] flex flex-col">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-8 space-y-4">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EAE6FD] border border-[#7765E8]/35 text-[#25213F] text-2xs font-semibold">
            <Layers className="w-3.5 h-3.5 text-[#7765E8]" aria-hidden="true" />
            <span>System Architecture &amp; Technology Stack</span>
          </span>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-[#25213F] tracking-tight">
            How RESPONDA Works &amp; What Powers It
          </h1>
          <p className="text-base text-[#524D6E] max-w-3xl leading-relaxed">
            A complete walkthrough of our fail-closed image pipeline, rule-based clinical triage,
            role-isolated backend, and full-stack engineering choices.
          </p>
        </section>

        {/* Interactive 6-Node Flow */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
          <SystemFlowDiagram />
        </section>

        {/* Detailed Decision & Safety Flowchart */}
        <section className="bg-surface border-y border-[#E8DDD4] py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div>
              <span className="text-2xs font-bold uppercase tracking-wider text-[#FF796D] flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                End-to-End Decision Flowchart
              </span>
              <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#25213F] mt-1">
                Three protected pathways from intake to clinician decision
              </h2>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              {/* Branch 1: Emergency */}
              <motion.div
                initial={{ opacity: 0.95, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                className="rounded-[22px] border-2 border-emergency/40 bg-[#FFE5DA]/45 p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-emergency font-bold text-xs uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  <span>Pathway A · Emergency Bypass</span>
                </div>
                <div className="space-y-2.5 text-xs text-[#25213F]">
                  <div className="p-3 rounded-[12px] bg-white border border-[#E8DDD4] font-semibold">
                    1. Patient selects any critical red flag
                  </div>
                  <div className="text-center text-emergency font-bold">↓ (Zero Server / AI Wait)</div>
                  <div className="p-3 rounded-[12px] bg-emergency text-white font-bold">
                    2. Instant Emergency Screen (India 112 + 108)
                  </div>
                  <div className="text-center text-emergency font-bold">↓</div>
                  <div className="p-3 rounded-[12px] bg-white border border-[#E8DDD4]">
                    3. Live OpenStreetMap Nearby Hospital Locator &amp; Trusted Contacts
                  </div>
                </div>
              </motion.div>

              {/* Branch 2: Quality & AI Gate */}
              <motion.div
                initial={{ opacity: 0.95, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                className="rounded-[22px] border border-[#7765E8]/40 bg-[#EAE6FD]/55 p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#7765E8] font-bold text-xs uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Pathway B · Fail-Closed AI Gate</span>
                </div>
                <div className="space-y-2.5 text-xs text-[#25213F]">
                  <div className="p-3 rounded-[12px] bg-white border border-[#E8DDD4] font-semibold">
                    1. Upload (JPEG/PNG ≤ 10 MB) → Strip EXIF → Private UUID
                  </div>
                  <div className="text-center text-[#7765E8] font-bold">↓</div>
                  <div className="p-3 rounded-[12px] bg-white border border-[#E8DDD4]">
                    2. 8-Point Quality + ResNetAE OOD Check
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-[10px] bg-emergency/10 border border-emergency/25 text-emergency font-semibold">
                      REJECTED / OOD → Blocked (409)
                    </div>
                    <div className="p-2.5 rounded-[10px] bg-[#25213F] text-white font-semibold">
                      ACCEPTED → DenseNet-121
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Branch 3: Clinician & Journey */}
              <motion.div
                initial={{ opacity: 0.95, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                className="rounded-[22px] border border-[#A8D8F0] bg-[#E6F4FC]/60 p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#25213F] font-bold text-xs uppercase tracking-wider">
                  <Stethoscope className="w-4 h-4 text-[#7765E8]" aria-hidden="true" />
                  <span>Pathway C · Clinician &amp; Journey</span>
                </div>
                <div className="space-y-2.5 text-xs text-[#25213F]">
                  <div className="p-3 rounded-[12px] bg-white border border-[#E8DDD4] font-semibold">
                    1. Rule-Based Triage (EMERGENCY &gt; PRIORITY &gt; MANUAL &gt; ROUTINE)
                  </div>
                  <div className="text-center text-[#7765E8] font-bold">↓</div>
                  <div className="p-3 rounded-[12px] bg-white border border-[#E8DDD4]">
                    2. Clinician Claims Case → Inspects X-Ray + 18 Indicators
                  </div>
                  <div className="text-center text-[#7765E8] font-bold">↓</div>
                  <div className="p-3 rounded-[12px] bg-[#25213F] text-white font-semibold">
                    3. Audited Review + Referral → Patient Health Journey (Zero Raw Scores)
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Full Tech Stack Breakdown */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
          <div className="max-w-2xl">
            <span className="text-2xs font-bold uppercase tracking-wider text-[#7765E8]">
              Complete Technology Stack
            </span>
            <h2 className="font-heading text-lg sm:text-xl font-extrabold text-[#25213F] mt-1">
              Every tool, model, and security layer we use
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {STACK_GROUPS.map((group) => {
              const Icon = group.icon
              return (
                <div key={group.title} className={`rounded-[22px] border p-6 shadow-card space-y-4 ${group.tone}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-white text-[#25213F] flex items-center justify-center shadow-sm">
                        <Icon className="w-5 h-5 text-[#7765E8]" aria-hidden="true" />
                      </div>
                      <h3 className="font-heading text-md font-bold text-[#25213F]">{group.title}</h3>
                    </div>
                    <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-full bg-white text-[#25213F] border border-[#E8DDD4]">
                      {group.badge}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-[#25213F]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#7765E8] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <Link to="/register">
              <Button variant="coral" size="lg">
                <span>Try Patient Portal</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/about">
              <Button variant="outline" size="lg">
                <span>Meet the Team</span>
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
