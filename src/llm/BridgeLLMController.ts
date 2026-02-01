/**
 * Bridge-Aware LLM Controller
 * Routes LLM messages through bridge or local depending on mode
 */

import { LLMController } from './LLMController'
import { useBridge } from '../store/bridgeStore'

export class BridgeLLMController {
  private localController: LLMController | null = null
  private apiKey: string

  constructor(apiKey: string) {
    this.apiKey = apiKey
    this.localController = new LLMController(apiKey)
  }

  /**
   * Send message - routes through bridge or local based on mode
   */
  async sendMessage(userMessage: string): Promise<string> {
    const bridgeState = useBridge.getState()

    // Use bridge if in Reaper mode and connected
    if (bridgeState.mode === 'reaper' && bridgeState.connected && bridgeState.bridgeClient) {
      try {
        console.log('Sending message via bridge...')
        const response = await bridgeState.bridgeClient.sendChatMessage(userMessage)
        return response.text
      } catch (error) {
        console.error('Bridge message failed, falling back to local:', error)
        // Fall through to local processing
      }
    }

    // Use local LLM controller
    if (!this.localController) {
      this.localController = new LLMController(this.apiKey)
    }

    return await this.localController.sendMessage(userMessage)
  }

  /**
   * Clear conversation history
   */
  async clearHistory(): Promise<void> {
    const bridgeState = useBridge.getState()

    // Clear bridge history if connected
    if (bridgeState.mode === 'reaper' && bridgeState.connected && bridgeState.bridgeClient) {
      try {
        await bridgeState.bridgeClient.clearHistory()
      } catch (error) {
        console.error('Failed to clear bridge history:', error)
      }
    }

    // Always clear local history
    if (this.localController) {
      this.localController.clearHistory()
    }
  }

  /**
   * Get current mode
   */
  isUsingBridge(): boolean {
    const bridgeState = useBridge.getState()
    return bridgeState.mode === 'reaper' && bridgeState.connected
  }

  /**
   * Update API key
   */
  updateApiKey(apiKey: string): void {
    this.apiKey = apiKey
    this.localController = new LLMController(apiKey)
  }
}
