import { fetchCompositionDetail } from '@/lib/api/composition'
import { fetchContentDetail } from '@/lib/api/content'

/** The lesson text (LMD) of a lesson, from its story's lesson_text block. */
export async function lessonText(id: number): Promise<string> {
  const detail = await fetchContentDetail('lesson', id)
  const storyId = Number((detail.fields as Record<string, unknown>)?.storyId)
  if (!storyId) return ''
  const story = await fetchCompositionDetail(storyId)
  for (const section of story.sections ?? [])
    for (const block of section.blocks ?? [])
      if (block.blockType === 'lesson_text') {
        const lmd = (block.settings as Record<string, unknown>)?.lmd
        return typeof lmd === 'string' ? lmd : ''
      }
  return ''
}
