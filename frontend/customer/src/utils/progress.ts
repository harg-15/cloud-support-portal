export interface SectionProgress {
  id: string
  title: string
  /** Required fields in the section that are still empty or invalid */
  remaining: number
}

export function completedCount(sections: SectionProgress[]) {
  return sections.filter((section) => section.remaining === 0).length
}
