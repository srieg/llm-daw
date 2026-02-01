/**
 * WebSocket Server for Web UI Communication
 * Handles real-time bidirectional communication between browser and bridge
 */

import { WebSocketServer } from 'ws';

export class BridgeWebSocketServer {
  constructor(port) {
    this.port = port;
    this.wss = null;
    this.clients = new Set();
    this.messageHandlers = new Map();
  }

  /**
   * Start the WebSocket server
   */
  start() {
    this.wss = new WebSocketServer({ port: this.port });

    this.wss.on('connection', (ws, req) => {
      const clientId = this.generateClientId();
      console.log(`WebSocket client connected: ${clientId} from ${req.socket.remoteAddress}`);

      this.clients.add(ws);
      ws.clientId = clientId;

      // Send welcome message
      this.sendToClient(ws, {
        type: 'connection',
        status: 'connected',
        clientId: clientId,
        timestamp: Date.now()
      });

      // Handle incoming messages
      ws.on('message', async (data) => {
        try {
          const message = JSON.parse(data.toString());
          console.log(`Received message from ${clientId}:`, message.type);

          await this.handleMessage(ws, message);
        } catch (error) {
          console.error(`Error handling message from ${clientId}:`, error);
          this.sendError(ws, 'Invalid message format', error.message);
        }
      });

      // Handle client disconnect
      ws.on('close', () => {
        console.log(`WebSocket client disconnected: ${clientId}`);
        this.clients.delete(ws);
      });

      // Handle errors
      ws.on('error', (error) => {
        console.error(`WebSocket error for ${clientId}:`, error);
      });
    });

    console.log(`WebSocket server listening on port ${this.port}`);
  }

  /**
   * Register a message handler for a specific message type
   * @param {string} type - Message type to handle
   * @param {function} handler - Handler function (ws, message) => Promise<any>
   */
  on(type, handler) {
    this.messageHandlers.set(type, handler);
  }

  /**
   * Handle incoming message
   */
  async handleMessage(ws, message) {
    const { type, id } = message;

    // Find handler for message type
    const handler = this.messageHandlers.get(type);

    if (!handler) {
      console.warn(`No handler registered for message type: ${type}`);
      this.sendError(ws, `Unknown message type: ${type}`);
      return;
    }

    try {
      // Execute handler
      const result = await handler(ws, message);

      // Send success response
      this.sendToClient(ws, {
        type: `${type}_response`,
        id: id,
        success: true,
        data: result,
        timestamp: Date.now()
      });
    } catch (error) {
      console.error(`Error handling ${type}:`, error);

      // Send error response
      this.sendToClient(ws, {
        type: `${type}_response`,
        id: id,
        success: false,
        error: error.message,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Send message to specific client
   */
  sendToClient(ws, message) {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * Send error message to client
   */
  sendError(ws, error, details = null) {
    this.sendToClient(ws, {
      type: 'error',
      error: error,
      details: details,
      timestamp: Date.now()
    });
  }

  /**
   * Broadcast message to all connected clients
   */
  broadcast(message) {
    const data = JSON.stringify(message);
    this.clients.forEach((client) => {
      if (client.readyState === client.OPEN) {
        client.send(data);
      }
    });
  }

  /**
   * Generate unique client ID
   */
  generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get count of connected clients
   */
  getClientCount() {
    return this.clients.size;
  }

  /**
   * Stop the WebSocket server
   */
  stop() {
    if (this.wss) {
      // Close all client connections
      this.clients.forEach((client) => {
        client.close(1000, 'Server shutting down');
      });

      // Close server
      this.wss.close(() => {
        console.log('WebSocket server closed');
      });
    }
  }
}

export default BridgeWebSocketServer;
