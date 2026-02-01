import { useEffect, useState } from 'react'
import { useBridge, initializeBridgeStore } from './store/bridgeStore'
import { useBridgeDAW } from './store/bridgeDAWStore'
import { BridgeLLMController } from './llm/BridgeLLMController'
import type { Message } from './llm/LLMController'
import { ChatInterface } from './components/ChatInterface'
import { TrackList } from './components/TrackList'
import { TransportControls } from './components/TransportControls'
import { ConnectionStatus } from './components/ConnectionStatus'
import { ModeToggle } from './components/ModeToggle'
import { ReaperProjectInfo } from './components/ReaperProjectInfo'
import { TimelineView } from './components/TimelineView'

console.log('App.tsx loaded')

function App() {
  console.log('App component rendering')
  const bridgeDAWActions = useBridgeDAW(state => state.actions)
  const bridgeMode = useBridge(state => state.mode)
  const bridgeConnected = useBridge(state => state.connected)
  const bridgeActions = useBridge(state => state.actions)

  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [llmController, setLLMController] = useState<BridgeLLMController | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [bridgeUrlInput, setBridgeUrlInput] = useState('ws://localhost:3002')

  useEffect(() => {
    // Initialize bridge store with saved preferences
    initializeBridgeStore()

    // Initialize audio engine
    bridgeDAWActions.initAudio().catch(error => {
      console.error('Failed to initialize audio:', error)
    })

    // Check for saved API key
    const savedKey = localStorage.getItem('anthropic_api_key')
    if (savedKey) {
      setApiKey(savedKey)
      setLLMController(new BridgeLLMController(savedKey))
    } else {
      setShowSettings(true)
    }

    // Load saved bridge URL
    const savedBridgeUrl = localStorage.getItem('bridge_url')
    if (savedBridgeUrl) {
      setBridgeUrlInput(savedBridgeUrl)
    }

    // Auto-connect if in Reaper mode
    const savedMode = localStorage.getItem('daw_mode')
    if (savedMode === 'reaper') {
      bridgeActions.connect().catch(error => {
        console.error('Failed to auto-connect to bridge:', error)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSaveApiKey = () => {
    if (apiKeyInput.trim()) {
      localStorage.setItem('anthropic_api_key', apiKeyInput)
      setApiKey(apiKeyInput)
      const controller = new BridgeLLMController(apiKeyInput)
      setLLMController(controller)
      setShowSettings(false)
    }
  }

  const handleSaveBridgeUrl = () => {
    if (bridgeUrlInput.trim()) {
      localStorage.setItem('bridge_url', bridgeUrlInput)
    }
  }

  const handleSendMessage = async (userMessage: string) => {
    if (!llmController) {
      alert('Please configure your Anthropic API key first')
      setShowSettings(true)
      return
    }

    // Add user message
    setMessages(prev => [...prev, { role: 'user', content: userMessage }])
    setIsLoading(true)

    try {
      const response = await llmController.sendMessage(userMessage)
      setMessages(prev => [...prev, { role: 'assistant', content: response }])
    } catch (error) {
      console.error('LLM Error:', error)
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}`
        }
      ])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="h-screen flex flex-col bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="bg-zinc-900 border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">LLM DAW</h1>
            <p className="text-sm text-zinc-400">
              AI-Powered Digital Audio Workstation
              {bridgeMode === 'reaper' && (
                <span className="ml-2 text-purple-400">
                  • Reaper Mode {bridgeConnected ? '(Connected)' : '(Disconnected)'}
                </span>
              )}
            </p>
          </div>
          <button
            onClick={() => setShowSettings(true)}
            className="bg-zinc-800 hover:bg-zinc-700 px-4 py-2 rounded-lg transition-colors"
          >
            ⚙️ Settings
          </button>
        </div>
      </header>

      {/* Connection Status */}
      <ConnectionStatus />

      {/* Reaper Project Info */}
      <ReaperProjectInfo />

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Track list */}
        <TrackList />

        {/* Center area */}
        <div className="flex-1 flex flex-col">
          {/* Timeline View */}
          <TimelineView className="flex-1" onSendMessage={handleSendMessage} />

          {/* Transport controls */}
          <TransportControls />
        </div>

        {/* Chat interface */}
        <div className="w-96">
          <ChatInterface
            messages={messages}
            onSendMessage={handleSendMessage}
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* Settings modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-zinc-900 rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-4">Settings</h2>

            <div className="space-y-6">
              {/* Mode Toggle */}
              <ModeToggle />

              {/* Bridge URL (only in Reaper mode) */}
              {bridgeMode === 'reaper' && (
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Bridge Server URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={bridgeUrlInput}
                      onChange={(e) => setBridgeUrlInput(e.target.value)}
                      placeholder="ws://localhost:3002"
                      className="flex-1 bg-zinc-800 text-white rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      onClick={handleSaveBridgeUrl}
                      className="bg-zinc-700 hover:bg-zinc-600 px-4 py-2 rounded transition-colors"
                    >
                      Save
                    </button>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    WebSocket URL of the bridge server
                  </p>
                </div>
              )}

              {/* API Key */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Anthropic API Key
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="sk-ant-..."
                  className="w-full bg-zinc-800 text-white rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-zinc-500 mt-1">
                  Get your API key from{' '}
                  <a
                    href="https://console.anthropic.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:underline"
                  >
                    console.anthropic.com
                  </a>
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleSaveApiKey}
                  disabled={!apiKeyInput.trim()}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-medium transition-colors"
                >
                  Save Settings
                </button>
                {apiKey && (
                  <button
                    onClick={() => setShowSettings(false)}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
