/**
 * Bridge WebSocket Client
 * Manages bidirectional WebSocket communication with the bridge server
 * Handles connection, reconnection, message routing, and error recovery
 */

export type BridgeMode = 'web-only' | 'reaper'

export interface BridgeMessage {
  type: string
  id?: string
  data?: any
  success?: boolean
  error?: string
  timestamp?: number
}

export interface BridgeConnectionState {
  mode: BridgeMode
  connected: boolean
  connecting: boolean
  error: string | null
  clientId: string | null
  serverInfo: {
    mcpConnected: boolean
    toolCount: number
    clientCount: number
  } | null
}

export interface ChatResponse {
  text: string
  usage?: any
  model?: string
}

export type MessageHandler = (message: BridgeMessage) => void
export type ConnectionHandler = (connected: boolean) => void
export type ErrorHandler = (error: Error) => void

/**
 * Bridge WebSocket Client
 * Manages real-time communication with the bridge server for Reaper integration
 */
export class BridgeClient {
  private ws: WebSocket | null = null
  private url: string
  private reconnectTimer: NodeJS.Timeout | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 2000
  private heartbeatTimer: NodeJS.Timeout | null = null
  private heartbeatInterval = 30000

  // Message handling
  private messageHandlers = new Map<string, MessageHandler>()
  private pendingRequests = new Map<string, {
    resolve: (value: any) => void
    reject: (error: Error) => void
    timeout: NodeJS.Timeout
  }>()
  private requestTimeout = 30000

  // Connection state callbacks
  private onConnectionChange: ConnectionHandler | null = null
  private onError: ErrorHandler | null = null

  // State
  private _connected = false
  private _connecting = false
  private _clientId: string | null = null

  constructor(url: string = 'ws://localhost:3002') {
    this.url = url
  }

  /**
   * Get current connection status
   */
  get connected(): boolean {
    return this._connected
  }

  get connecting(): boolean {
    return this._connecting
  }

  get clientId(): string | null {
    return this._clientId
  }

  /**
   * Connect to bridge server
   */
  async connect(): Promise<void> {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      console.log('Bridge client already connected or connecting')
      return
    }

    this._connecting = true
    this.updateConnectionState()

    return new Promise((resolve, reject) => {
      try {
        console.log(`Connecting to bridge server at ${this.url}...`)
        this.ws = new WebSocket(this.url)

        this.ws.onopen = () => {
          console.log('Bridge WebSocket connected')
          this._connected = true
          this._connecting = false
          this.reconnectAttempts = 0
          this.updateConnectionState()
          this.startHeartbeat()
          resolve()
        }

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data)
        }

        this.ws.onerror = (event) => {
          console.error('Bridge WebSocket error:', event)
          const error = new Error('WebSocket connection error')
          if (this.onError) {
            this.onError(error)
          }
          if (this._connecting) {
            reject(error)
          }
        }

        this.ws.onclose = (event) => {
          console.log(`Bridge WebSocket closed (code: ${event.code}, reason: ${event.reason})`)
          this._connected = false
          this._connecting = false
          this.updateConnectionState()
          this.stopHeartbeat()

          // Clear pending requests
          this.pendingRequests.forEach(req => {
            req.reject(new Error('Connection closed'))
            clearTimeout(req.timeout)
          })
          this.pendingRequests.clear()

          // Attempt reconnection if not a clean close
          if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.scheduleReconnect()
          }
        }

        // Connection timeout
        setTimeout(() => {
          if (this._connecting && !this._connected) {
            reject(new Error('Connection timeout'))
            this.ws?.close()
          }
        }, 10000)

      } catch (error) {
        this._connecting = false
        this.updateConnectionState()
        reject(error)
      }
    })
  }

  /**
   * Disconnect from bridge server
   */
  disconnect(): void {
    console.log('Disconnecting from bridge server')

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    this.stopHeartbeat()

    if (this.ws) {
      this.ws.close(1000, 'Client disconnect')
      this.ws = null
    }

    this._connected = false
    this._connecting = false
    this._clientId = null
    this.reconnectAttempts = 0
    this.updateConnectionState()
  }

  /**
   * Send a message and wait for response
   */
  async sendRequest<T = any>(type: string, data?: any): Promise<T> {
    if (!this._connected || !this.ws) {
      throw new Error('Bridge client not connected')
    }

    const id = this.generateMessageId()
    const message: BridgeMessage = {
      type,
      id,
      data,
      timestamp: Date.now()
    }

    return new Promise((resolve, reject) => {
      // Set up timeout
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(id)
        reject(new Error(`Request timeout: ${type}`))
      }, this.requestTimeout)

      // Store pending request
      this.pendingRequests.set(id, { resolve, reject, timeout })

      // Send message
      try {
        this.ws!.send(JSON.stringify(message))
      } catch (error) {
        this.pendingRequests.delete(id)
        clearTimeout(timeout)
        reject(error)
      }
    })
  }

  /**
   * Send a fire-and-forget message
   */
  send(type: string, data?: any): void {
    if (!this._connected || !this.ws) {
      console.warn('Cannot send message: not connected')
      return
    }

    const message: BridgeMessage = {
      type,
      data,
      timestamp: Date.now()
    }

    this.ws.send(JSON.stringify(message))
  }

  /**
   * Register a message handler for a specific message type
   */
  on(type: string, handler: MessageHandler): void {
    this.messageHandlers.set(type, handler)
  }

  /**
   * Unregister a message handler
   */
  off(type: string): void {
    this.messageHandlers.delete(type)
  }

  /**
   * Set connection state change callback
   */
  onConnectionStateChange(callback: ConnectionHandler): void {
    this.onConnectionChange = callback
  }

  /**
   * Set error callback
   */
  onErrorCallback(callback: ErrorHandler): void {
    this.onError = callback
  }

  /**
   * API Methods - High-level interface for DAW operations
   */

  /**
   * Send chat message to Claude via bridge
   */
  async sendChatMessage(text: string): Promise<ChatResponse> {
    const response = await this.sendRequest<ChatResponse>('chat_message', { text })
    return response
  }

  /**
   * Get available Reaper MCP tools
   */
  async getTools(): Promise<any[]> {
    const response = await this.sendRequest<{ tools: any[], count: number }>('get_tools')
    return response.tools
  }

  /**
   * Execute a Reaper tool directly
   */
  async executeTool(toolName: string, args: any): Promise<any> {
    return await this.sendRequest('execute_tool', { toolName, args })
  }

  /**
   * Get conversation history
   */
  async getHistory(): Promise<any[]> {
    const response = await this.sendRequest<{ history: any[] }>('get_history')
    return response.history
  }

  /**
   * Clear conversation history
   */
  async clearHistory(): Promise<void> {
    await this.sendRequest('clear_history')
  }

  /**
   * Send ping to check connection
   */
  async ping(): Promise<{
    pong: boolean
    timestamp: number
    clientCount: number
    mcpConnected: boolean
  }> {
    return await this.sendRequest('ping')
  }

  /**
   * Get Reaper transport state (playhead position, playing status, etc.)
   */
  async getTransportState(): Promise<{
    position: number       // Position in seconds
    playState: number      // 0=stopped, 1=playing, 2=paused, 5=recording, 6=record paused
    tempo: number          // BPM
    timeSignature: { numerator: number; denominator: number }
  }> {
    try {
      const result = await this.executeTool('reaper_get_transport_state', {})
      return {
        position: result.position || 0,
        playState: result.playState || 0,
        tempo: result.tempo || 120,
        timeSignature: result.timeSignature || { numerator: 4, denominator: 4 }
      }
    } catch (error) {
      console.error('Failed to get transport state:', error)
      return {
        position: 0,
        playState: 0,
        tempo: 120,
        timeSignature: { numerator: 4, denominator: 4 }
      }
    }
  }

  /**
   * Get Reaper project info (tracks, items, etc.)
   */
  async getProjectInfo(): Promise<{
    name: string
    trackCount: number
    tempo: number
    length: number
  }> {
    try {
      const result = await this.executeTool('reaper_get_project_info', {})
      return {
        name: result.name || 'Untitled',
        trackCount: result.trackCount || 0,
        tempo: result.tempo || 120,
        length: result.length || 0
      }
    } catch (error) {
      console.error('Failed to get project info:', error)
      return {
        name: 'Untitled',
        trackCount: 0,
        tempo: 120,
        length: 0
      }
    }
  }

  /**
   * Handle incoming WebSocket message
   */
  private handleMessage(data: string): void {
    try {
      const message: BridgeMessage = JSON.parse(data)

      // Handle connection acknowledgment
      if (message.type === 'connection' && message.data?.clientId) {
        this._clientId = message.data.clientId
        console.log(`Bridge client ID: ${this._clientId}`)
      }

      // Handle response to pending request
      if (message.id && this.pendingRequests.has(message.id)) {
        const pending = this.pendingRequests.get(message.id)!
        this.pendingRequests.delete(message.id)
        clearTimeout(pending.timeout)

        if (message.success !== false && !message.error) {
          pending.resolve(message.data)
        } else {
          pending.reject(new Error(message.error || 'Request failed'))
        }
        return
      }

      // Handle broadcast/push messages
      const handler = this.messageHandlers.get(message.type)
      if (handler) {
        handler(message)
      }

    } catch (error) {
      console.error('Error handling bridge message:', error)
    }
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      return
    }

    this.reconnectAttempts++
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1)

    console.log(`Scheduling reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms`)

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect().catch(error => {
        console.error('Reconnect failed:', error)
      })
    }, delay)
  }

  /**
   * Start heartbeat to keep connection alive
   */
  private startHeartbeat(): void {
    this.stopHeartbeat()

    this.heartbeatTimer = setInterval(async () => {
      try {
        await this.ping()
      } catch (error) {
        console.error('Heartbeat ping failed:', error)
      }
    }, this.heartbeatInterval)
  }

  /**
   * Stop heartbeat timer
   */
  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  /**
   * Update connection state and notify listeners
   */
  private updateConnectionState(): void {
    if (this.onConnectionChange) {
      this.onConnectionChange(this._connected)
    }
  }

  /**
   * Generate unique message ID
   */
  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}

// Singleton instance
let bridgeClientInstance: BridgeClient | null = null

/**
 * Get or create bridge client singleton
 */
export function getBridgeClient(url?: string): BridgeClient {
  if (!bridgeClientInstance) {
    bridgeClientInstance = new BridgeClient(url)
  }
  return bridgeClientInstance
}

/**
 * Reset bridge client singleton (useful for testing)
 */
export function resetBridgeClient(): void {
  if (bridgeClientInstance) {
    bridgeClientInstance.disconnect()
    bridgeClientInstance = null
  }
}
