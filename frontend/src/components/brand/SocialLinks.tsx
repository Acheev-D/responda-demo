import { Github, Linkedin, Instagram } from 'lucide-react'

interface SocialLinksProps {
  github?: string | null
  linkedin?: string | null
  instagram?: string | null
  inverted?: boolean
}

export function SocialLinks({ github, linkedin, instagram, inverted = false }: SocialLinksProps) {
  const items = [
    { label: 'GitHub', href: github, icon: Github },
    { label: 'LinkedIn', href: linkedin, icon: Linkedin },
    { label: 'Instagram', href: instagram, icon: Instagram },
  ].filter((item): item is { label: string; href: string; icon: typeof Github } => Boolean(item.href && item.href.startsWith('http')))

  if (items.length === 0) return null

  return (
    <div className="flex items-center gap-2">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <a
            key={item.label}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.label}
            className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors ${
              inverted
                ? 'border-white/20 bg-white/10 text-[#EAE4FF] hover:bg-[#8065E8] hover:text-white'
                : 'border-[#E6DFEE] bg-[#FFF9F3] text-[#292344] hover:bg-[#EAE4FF] hover:border-[#8065E8]'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
          </a>
        )
      })}
    </div>
  )
}
