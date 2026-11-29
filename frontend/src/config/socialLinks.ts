/**
 * Centralized social media & repository links for RESPONDA team & footer.
 * Replace null with valid https:// URLs when ready. Unavailable links are hidden automatically.
 */

export interface SocialLinksConfig {
  projectGithub: string | null
  umang: {
    github: string | null
    linkedin: string | null
    instagram: string | null
  }
  acheev: {
    github: string | null
    linkedin: string | null
    instagram: string | null
  }
}

export const socialLinks: SocialLinksConfig = {
  projectGithub: null,
  umang: {
    github: null,
    linkedin: null,
    instagram: null,
  },
  acheev: {
    github: null,
    linkedin: null,
    instagram: null,
  },
}
