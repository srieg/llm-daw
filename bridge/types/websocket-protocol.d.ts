/**
 * LLM DAW WebSocket Protocol Type Definitions
 * Version: 1.0.0
 *
 * These types define the complete WebSocket protocol for communication
 * between the React UI client and the Node.js bridge server.
 *
 * @packageDocumentation
 */

// =============================================================================
// Base Types
// =============================================================================

/**
 * Protocol version using semantic versioning
 */
export type ProtocolVersion = string; // e.g., "1.0.0"

/**
 * Unique identifier for messages and clients
 */
export type MessageId = string; // e.g., "msg_1732281234567_abc"
export type ClientId = string; // e.g., "client_1732281234567_xyz"

/**
 * Unix timestamp in milliseconds
 */
export type Timestamp = number;

/**
 * Message type discriminator
 */
export type MessageType = string;

// =============================================================================
// Base Message Structures
// =============================================================================

/**
 * Base structure for all WebSocket messages
 */
export interface BaseMessage {
  type: MessageType;
  timestamp: Timestamp;
  version?: ProtocolVersion;
}

/**
 * Base structure for client requests
 */
export interface BaseRequest extends BaseMessage {
  id: MessageId;
  data?: unknown;
}

/**
 * Base structure for server responses
 */
export interface BaseResponse<T = unknown> extends BaseMessage {
  id: MessageId;
  success: boolean;
  data: T | null;
  error: ErrorPayload | null;
}

/**
 * Base structure for server events (no request correlation)
 */
export interface BaseEvent extends BaseMessage {
  data: unknown;
}

// =============================================================================
// Error Types
// =============================================================================

/**
 * Standard error codes
 */
export enum ErrorCode {
  INVALID_MESSAGE = 'INVALID_MESSAGE',
  UNKNOWN_MESSAGE_TYPE = 'UNKNOWN_MESSAGE_TYPE',
  INVALID_PAYLOAD = 'INVALID_PAYLOAD',
  MCP_DISCONNECTED = 'MCP_DISCONNECTED',
  MCP_TOOL_NOT_FOUND = 'MCP_TOOL_NOT_FOUND',
  MCP_TOOL_EXECUTION_FAILED = 'MCP_TOOL_EXECUTION_FAILED',
  CLAUDE_API_ERROR = 'CLAUDE_API_ERROR',
  CLAUDE_RATE_LIMIT = 'CLAUDE_RATE_LIMIT',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  TIMEOUT = 'TIMEOUT',
  NOT_AUTHENTICATED = 'NOT_AUTHENTICATED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  PROTOCOL_VERSION_MISMATCH = 'PROTOCOL_VERSION_MISMATCH',
}

/**
 * Error payload structure
 */
export interface ErrorPayload {
  code: ErrorCode | string;
  message: string;
  details?: Record<string, unknown>;
  retryable: boolean;
  retryAfter?: number; // milliseconds
}

/**
 * Error details for validation failures
 */
export interface ValidationErrorDetails {
  field: string;
  expected: string;
  received: string;
}

/**
 * Error details for rate limiting
 */
export interface RateLimitErrorDetails {
  limit: number;
  remaining: number;
  resetAt: Timestamp;
}

// =============================================================================
// Connection Messages
// =============================================================================

/**
 * Server capabilities advertised on connection
 */
export interface ServerCapabilities {
  maxMessageSize: number;
  compressionSupported: boolean;
  batchRequestsSupported: boolean;
}

/**
 * Connection acknowledgment sent by server
 */
export interface ConnectionAckMessage extends BaseMessage {
  type: 'connection_ack';
  version: ProtocolVersion;
  clientId: ClientId;
  capabilities: ServerCapabilities;
}

/**
 * Disconnect reasons
 */
export enum DisconnectReason {
  CLIENT_REQUESTED = 'client_requested',
  SERVER_SHUTDOWN = 'server_shutdown',
  IDLE_TIMEOUT = 'idle_timeout',
  PROTOCOL_ERROR = 'protocol_error',
}

/**
 * Graceful disconnection message
 */
export interface DisconnectMessage extends BaseMessage {
  type: 'disconnect';
  reason: DisconnectReason;
  message?: string;
}

/**
 * Heartbeat ping request
 */
export interface PingRequest extends BaseRequest {
  type: 'ping';
}

/**
 * Heartbeat ping response data
 */
export interface PingResponseData {
  pong: true;
  serverTime: Timestamp;
  clientCount: number;
  mcpConnected: boolean;
  toolsAvailable: number;
}

/**
 * Heartbeat ping response
 */
export interface PingResponse extends BaseResponse<PingResponseData> {
  type: 'ping_response';
}

// =============================================================================
// AI Chat Messages
// =============================================================================

/**
 * Optional context for chat messages
 */
export interface ChatMessageContext {
  trackId?: string;
  clipId?: string;
  timestamp?: Timestamp;
  [key: string]: unknown;
}

/**
 * Chat message request data
 */
export interface ChatMessageRequestData {
  text: string;
  context?: ChatMessageContext | null;
}

/**
 * Chat message request
 */
export interface ChatMessageRequest extends BaseRequest {
  type: 'chat_message';
  data: ChatMessageRequestData;
}

/**
 * Claude API usage statistics
 */
export interface ClaudeUsage {
  input_tokens: number;
  output_tokens: number;
}

/**
 * Chat message response data
 */
export interface ChatMessageResponseData {
  text: string;
  usage: ClaudeUsage;
  model: string;
  toolsExecuted: number;
}

/**
 * Chat message response
 */
export interface ChatMessageResponse extends BaseResponse<ChatMessageResponseData> {
  type: 'chat_message_response';
}

/**
 * Chat processing status
 */
export enum ChatProcessingStatus {
  THINKING = 'thinking',
  EXECUTING_TOOLS = 'executing_tools',
  FINALIZING = 'finalizing',
}

/**
 * Chat processing progress
 */
export interface ChatProcessingProgress {
  currentStep: number;
  totalSteps: number;
  description: string;
}

/**
 * Chat processing event
 */
export interface ChatProcessingEvent extends BaseEvent {
  type: 'chat_processing';
  messageId: MessageId;
  status: ChatProcessingStatus;
  progress: ChatProcessingProgress;
}

// =============================================================================
// MCP Tool Messages
// =============================================================================

/**
 * MCP tool input schema (JSON Schema)
 */
export interface MCPToolInputSchema {
  type: 'object';
  properties: Record<string, unknown>;
  required?: string[];
}

/**
 * MCP tool definition
 */
export interface MCPTool {
  name: string;
  description: string;
  inputSchema: MCPToolInputSchema;
}

/**
 * Get tools request
 */
export interface GetToolsRequest extends BaseRequest {
  type: 'get_tools';
}

/**
 * Get tools response data
 */
export interface GetToolsResponseData {
  tools: MCPTool[];
  count: number;
  profile: string;
}

/**
 * Get tools response
 */
export interface GetToolsResponse extends BaseResponse<GetToolsResponseData> {
  type: 'get_tools_response';
}

/**
 * Execute tool request data
 */
export interface ExecuteToolRequestData {
  toolName: string;
  args: Record<string, unknown>;
}

/**
 * Execute tool request
 */
export interface ExecuteToolRequest extends BaseRequest {
  type: 'execute_tool';
  data: ExecuteToolRequestData;
}

/**
 * MCP tool result content block
 */
export interface MCPToolResultContent {
  type: 'text' | 'image' | 'resource';
  text?: string;
  data?: string;
  mimeType?: string;
  uri?: string;
}

/**
 * Execute tool response data
 */
export interface ExecuteToolResponseData {
  content: MCPToolResultContent[];
}

/**
 * Execute tool response
 */
export interface ExecuteToolResponse extends BaseResponse<ExecuteToolResponseData> {
  type: 'execute_tool_response';
}

/**
 * Tool execution status
 */
export enum ToolExecutionStatus {
  STARTED = 'started',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

/**
 * Tool execution progress event
 */
export interface ToolExecutionProgressEvent extends BaseEvent {
  type: 'tool_execution_progress';
  toolName: string;
  executionId: string;
  status: ToolExecutionStatus;
  progress: number; // 0-100
  message: string;
}

// =============================================================================
// History Management Messages
// =============================================================================

/**
 * Get history request data
 */
export interface GetHistoryRequestData {
  limit?: number;
  beforeId?: string;
}

/**
 * Get history request
 */
export interface GetHistoryRequest extends BaseRequest {
  type: 'get_history';
  data?: GetHistoryRequestData;
}

/**
 * Conversation message role
 */
export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

/**
 * Conversation history entry
 */
export interface ConversationMessage {
  role: MessageRole;
  content: string | unknown[];
  timestamp: Timestamp;
}

/**
 * Get history response data
 */
export interface GetHistoryResponseData {
  history: ConversationMessage[];
  hasMore: boolean;
  nextCursor: string | null;
}

/**
 * Get history response
 */
export interface GetHistoryResponse extends BaseResponse<GetHistoryResponseData> {
  type: 'get_history_response';
}

/**
 * Clear history request
 */
export interface ClearHistoryRequest extends BaseRequest {
  type: 'clear_history';
}

/**
 * Clear history response data
 */
export interface ClearHistoryResponseData {
  messagesCleared: number;
}

/**
 * Clear history response
 */
export interface ClearHistoryResponse extends BaseResponse<ClearHistoryResponseData> {
  type: 'clear_history_response';
}

// =============================================================================
// State Synchronization Messages
// =============================================================================

/**
 * State update type
 */
export enum StateUpdateType {
  CONNECTION = 'connection',
  TOOLS = 'tools',
  PROCESSING = 'processing',
}

/**
 * State update data
 */
export interface StateUpdateData {
  mcpConnected?: boolean;
  toolCount?: number;
  processingMessage?: boolean;
  clientCount?: number;
  [key: string]: unknown;
}

/**
 * State update event
 */
export interface StateUpdateEvent extends BaseEvent {
  type: 'state_update';
  updateType: StateUpdateType;
  data: StateUpdateData;
}

/**
 * Get server status request
 */
export interface GetServerStatusRequest extends BaseRequest {
  type: 'get_server_status';
}

/**
 * MCP status
 */
export interface MCPStatus {
  connected: boolean;
  toolsLoaded: number;
  profile: string;
}

/**
 * Claude status
 */
export interface ClaudeStatus {
  model: string;
  available: boolean;
}

/**
 * Clients status
 */
export interface ClientsStatus {
  connected: number;
  total: number;
}

/**
 * Server status data
 */
export interface ServerStatusData {
  version: string;
  protocolVersion: ProtocolVersion;
  uptime: number; // milliseconds
  mcp: MCPStatus;
  claude: ClaudeStatus;
  clients: ClientsStatus;
}

/**
 * Get server status response
 */
export interface GetServerStatusResponse extends BaseResponse<ServerStatusData> {
  type: 'get_server_status_response';
}

// =============================================================================
// Batch Request Messages
// =============================================================================

/**
 * Batch request item
 */
export interface BatchRequestItem {
  type: MessageType;
  id: MessageId;
  data?: unknown;
}

/**
 * Batch request data
 */
export interface BatchRequestData {
  requests: BatchRequestItem[];
  stopOnError?: boolean;
}

/**
 * Batch request
 */
export interface BatchRequest extends BaseRequest {
  type: 'batch_request';
  data: BatchRequestData;
}

/**
 * Batch response item
 */
export interface BatchResponseItem {
  type: MessageType;
  id: MessageId;
  success: boolean;
  data: unknown;
  error: ErrorPayload | null;
}

/**
 * Batch response data
 */
export interface BatchResponseData {
  responses: BatchResponseItem[];
  completed: number;
  failed: number;
}

/**
 * Batch response
 */
export interface BatchResponse extends BaseResponse<BatchResponseData> {
  type: 'batch_request_response';
}

// =============================================================================
// Authentication Messages (Future)
// =============================================================================

/**
 * Authentication request data
 */
export interface AuthenticateRequestData {
  token: string;
}

/**
 * Authentication request
 */
export interface AuthenticateRequest extends BaseRequest {
  type: 'authenticate';
  data: AuthenticateRequestData;
}

/**
 * Authentication response data
 */
export interface AuthenticateResponseData {
  authenticated: boolean;
  userId?: string;
  roles?: string[];
  expiresAt?: Timestamp;
}

/**
 * Authentication response
 */
export interface AuthenticateResponse extends BaseResponse<AuthenticateResponseData> {
  type: 'authenticate_response';
}

// =============================================================================
// Deprecation Metadata
// =============================================================================

/**
 * Deprecation information for messages
 */
export interface DeprecationInfo {
  version: ProtocolVersion;
  replacement: MessageType;
  removalVersion: ProtocolVersion;
}

/**
 * Message with deprecation metadata
 */
export interface DeprecatedMessage extends BaseMessage {
  deprecated: DeprecationInfo;
}

// =============================================================================
// Union Types for Message Discrimination
// =============================================================================

/**
 * All possible client request types
 */
export type ClientRequest =
  | PingRequest
  | ChatMessageRequest
  | GetToolsRequest
  | ExecuteToolRequest
  | GetHistoryRequest
  | ClearHistoryRequest
  | GetServerStatusRequest
  | BatchRequest
  | AuthenticateRequest;

/**
 * All possible server response types
 */
export type ServerResponse =
  | PingResponse
  | ChatMessageResponse
  | GetToolsResponse
  | ExecuteToolResponse
  | GetHistoryResponse
  | ClearHistoryResponse
  | GetServerStatusResponse
  | BatchResponse
  | AuthenticateResponse;

/**
 * All possible server event types
 */
export type ServerEvent =
  | ConnectionAckMessage
  | DisconnectMessage
  | ChatProcessingEvent
  | ToolExecutionProgressEvent
  | StateUpdateEvent;

/**
 * All possible WebSocket messages
 */
export type WebSocketMessage = ClientRequest | ServerResponse | ServerEvent;

// =============================================================================
// Type Guards
// =============================================================================

/**
 * Type guard to check if message is a request
 */
export function isRequest(message: WebSocketMessage): message is ClientRequest {
  return 'id' in message && !('success' in message);
}

/**
 * Type guard to check if message is a response
 */
export function isResponse(message: WebSocketMessage): message is ServerResponse {
  return 'id' in message && 'success' in message;
}

/**
 * Type guard to check if message is an event
 */
export function isEvent(message: WebSocketMessage): message is ServerEvent {
  return !('id' in message) || message.type === 'connection_ack' || message.type === 'disconnect';
}

/**
 * Type guard to check if response is successful
 */
export function isSuccessResponse<T>(response: BaseResponse<T>): response is BaseResponse<T> & { success: true; data: T } {
  return response.success === true && response.data !== null;
}

/**
 * Type guard to check if response is an error
 */
export function isErrorResponse<T>(response: BaseResponse<T>): response is BaseResponse<T> & { success: false; error: ErrorPayload } {
  return response.success === false && response.error !== null;
}

// =============================================================================
// Utility Types
// =============================================================================

/**
 * Extract request type from message type string
 */
export type RequestTypeFromString<T extends string> = Extract<ClientRequest, { type: T }>;

/**
 * Extract response type from message type string
 */
export type ResponseTypeFromString<T extends string> = Extract<ServerResponse, { type: T }>;

/**
 * Extract event type from message type string
 */
export type EventTypeFromString<T extends string> = Extract<ServerEvent, { type: T }>;

/**
 * Extract data type from request
 */
export type RequestData<T extends ClientRequest> = T extends { data: infer D } ? D : never;

/**
 * Extract data type from successful response
 */
export type ResponseData<T extends ServerResponse> = T extends BaseResponse<infer D> ? D : never;

/**
 * Message type to response type mapping
 */
export type RequestToResponse<T extends ClientRequest> = T extends PingRequest
  ? PingResponse
  : T extends ChatMessageRequest
  ? ChatMessageResponse
  : T extends GetToolsRequest
  ? GetToolsResponse
  : T extends ExecuteToolRequest
  ? ExecuteToolResponse
  : T extends GetHistoryRequest
  ? GetHistoryResponse
  : T extends ClearHistoryRequest
  ? ClearHistoryResponse
  : T extends GetServerStatusRequest
  ? GetServerStatusResponse
  : T extends BatchRequest
  ? BatchResponse
  : T extends AuthenticateRequest
  ? AuthenticateResponse
  : never;

// =============================================================================
// Constants
// =============================================================================

/**
 * Current protocol version
 */
export const PROTOCOL_VERSION: ProtocolVersion = '1.0.0';

/**
 * Default WebSocket port
 */
export const DEFAULT_WS_PORT = 3002;

/**
 * Heartbeat interval in milliseconds
 */
export const HEARTBEAT_INTERVAL = 30000;

/**
 * Request timeout in milliseconds
 */
export const REQUEST_TIMEOUT = 30000;

/**
 * Maximum message size in bytes
 */
export const MAX_MESSAGE_SIZE = 1048576; // 1 MB

/**
 * Rate limits (requests per minute)
 */
export const RATE_LIMITS = {
  CHAT_MESSAGE: 10,
  EXECUTE_TOOL: 30,
  GET_TOOLS: 60,
} as const;

// =============================================================================
// Export All
// =============================================================================

export default WebSocketMessage;
