// @vitest-environment node
import { expect, it, vi } from 'vitest'
import {
	advanceCampaign,
	editDraft,
	freezeDraft,
	listCampaigns,
	listReaders,
	previewDraft,
	renderDraft,
} from './campaigns'

const { admin, operation } = vi.hoisted(() => ({ admin: vi.fn(), operation: vi.fn() }))
vi.mock('./adminAuth', () => ({ requireAdmin: admin }))
vi.mock('#/services/campaigns.server', () => ({
	subscribers: operation,
	overview: operation,
	saveDraft: operation,
	testDraft: operation,
	publish: operation,
	sendNext: operation,
	renderPreview: operation,
}))
vi.mock('@tanstack/react-start', () => ({
	createServerFn: () => {
		const handler = (action: unknown) => action
		return { handler, validator: () => ({ handler }) }
	},
}))
const revision = { id: crypto.randomUUID(), revision: 1 }
it('blocks every campaign operation if the caller lacks verified admin access', async () => {
	admin.mockResolvedValue(null)
	for (const call of [
		() => listCampaigns(),
		() => listReaders({ data: { q: '', status: 'all' } }),
		() => editDraft({ data: { ...revision, subject: 'Hi', body: 'test' } }),
		() => freezeDraft({ data: revision }),
		() => previewDraft({ data: revision }),
		() => renderDraft({ data: revision }),
		() => advanceCampaign({ data: revision }),
	]) {
		await expect(call()).rejects.toThrow('Forbidden')
	}
	expect(operation).not.toHaveBeenCalled()
})
it('addresses tests to the verified admin only', async () => {
	admin.mockResolvedValue({ email: 'owner@example.org' })
	await previewDraft({ data: revision })
	expect(operation).toHaveBeenCalledWith(revision, 'owner@example.org')
})
