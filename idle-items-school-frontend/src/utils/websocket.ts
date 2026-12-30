/**
 * WebSocket 管理器
 * 单例模式，提供 subscribe/unsubscribe 接口
 * 支持自动重连（指数退避，最多 5 次）
 */

import { logger } from './logger';

interface StompHeaders {
  [key: string]: string;
}

type MessageHandler = (message: unknown) => void;

class WebSocketManager {
  private static instance: WebSocketManager;

  private ws: WebSocket | null = null;
  private connected = false;
  private token = '';
  private userId = '';
  private connectionState:
    | 'connecting'
    | 'connected'
    | 'disconnected'
    | 'reconnecting' = 'disconnected';

  /** 订阅列表（topic -> handler[]） */
  private subscriptions = new Map<string, Set<MessageHandler>>();
  /** 已发送的 STOMP 订阅 ID 集合（用于去重） */
  private stompSubscribedTopics = new Set<string>();

  // 重连相关
  private reconnectAttempt = 0;
  private maxReconnectAttempts = 5;
  private baseDelay = 1000;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** 标记是否为主动断开，主动断开时不触发自动重连 */
  private intentionalClose = false;
  private heartbeat?: ReturnType<typeof setInterval>;
  private handshake?: ReturnType<typeof setTimeout>;
  private lastReceived = 0;
  private rejectPending?: (reason: Error) => void;

  private constructor() {}

  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  /**
   * 建立 WebSocket 连接
   * @param userId 用户 ID（必填）
   * @param _token 已废弃，Cookie 认证下不再需要，保留仅为向后兼容
   */
  connect(userId: string, _token?: string): Promise<void> {
    this.clearTimer();
    this.closeSocket();
    this.intentionalClose = false;
    this.token = _token || '';
    this.userId = userId;
    this.connectionState = 'connecting';

    return new Promise((resolve, reject) => {
      const url = new URL('/ws-native', window.location.href);
      url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      if (import.meta.env.VITE_WS_PORT) url.port = import.meta.env.VITE_WS_PORT;
      let socket: WebSocket;
      try {
        socket = new WebSocket(url.href);
      } catch (error) {
        this.connectionState = 'disconnected';
        reject(error);
        this.scheduleReconnect();
        return;
      }
      this.ws = socket;
      this.rejectPending = reject;
      const failed = () => {
        if (socket !== this.ws) return;
        this.closeSocket();
        if (!this.intentionalClose) this.scheduleReconnect();
      };
      this.handshake = setTimeout(failed, 12000);
      socket.onopen = () => {
        if (socket !== this.ws) return;
        const headers: StompHeaders = {
          'accept-version': '1.1,1.0',
          'heart-beat': '4000,4000',
        };
        if (_token) headers.Authorization = 'Bearer ' + _token;
        this.sendFrame('CONNECT', headers);
      };
      socket.onmessage = (event) => {
        if (socket !== this.ws) return;
        this.lastReceived = Date.now();
        for (const frame of String(event.data).split('\0')) {
          if (frame.trimStart().startsWith('ERROR')) return failed();
          if (frame.trim()) this.handleIncoming(frame.trimStart(), resolve);
        }
      };
      socket.onerror = failed;
      socket.onclose = failed;
    });
  }

  private closeSocket() {
    clearTimeout(this.handshake);
    clearInterval(this.heartbeat);
    this.rejectPending?.(new Error('WebSocket 连接中断'));
    this.rejectPending = undefined;
    const socket = this.ws;
    this.ws = null;
    socket?.close();
    this.connected = false;
    this.connectionState = 'disconnected';
    this.stompSubscribedTopics.clear();
  }

  private startHeartbeat(header: string) {
    const [outgoing, incoming] = header.split(',').map(Number);
    if (!outgoing && !incoming) return;
    const interval = incoming ? Math.max(4000, incoming) : 4000;
    this.heartbeat = setInterval(() => {
      if (
        outgoing &&
        Date.now() - this.lastReceived > Math.max(outgoing, 4000) * 3
      ) {
        this.ws?.close();
      } else if (incoming && this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send('\n');
      }
    }, interval);
  }

  /** 订阅主题 */
  subscribe(topic: string, handler: MessageHandler): void {
    if (!this.subscriptions.has(topic)) {
      this.subscriptions.set(topic, new Set());
    }
    this.subscriptions.get(topic)!.add(handler);

    // 如果已连接且未发送过该主题的 STOMP SUBSCRIBE，立即发送
    if (
      this.connected &&
      this.userId &&
      !this.stompSubscribedTopics.has(topic)
    ) {
      this.sendStompSubscribe(topic);
    }
  }

  /** 取消订阅 */
  unsubscribe(topic: string, handler: MessageHandler): void {
    const handlers = this.subscriptions.get(topic);
    if (handlers) {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.subscriptions.delete(topic);
      }
    }
  }

  /** 发送消息 */
  send(
    chatId: string,
    senderId: string,
    receiverId: string,
    content: string,
    messageType: string = 'TEXT'
  ): boolean {
    if (!this.connected) return false;

    const payload = JSON.stringify({
      chatId,
      senderId,
      receiverId,
      content,
      messageType,
    });

    this.sendFrame(
      'SEND',
      {
        destination: '/app/chat/send',
        'content-type': 'application/json',
      },
      payload
    );

    return true;
  }

  /** 断开连接 */
  disconnect(): void {
    this.intentionalClose = true;
    this.clearTimer();
    this.closeSocket();
    this.subscriptions.clear();
    this.stompSubscribedTopics.clear();
    this.reconnectAttempt = 0;
  }

  isConnected(): boolean {
    return this.connected;
  }

  getConnectionState(): string {
    return this.connectionState;
  }

  // ==================== 内部方法 ====================

  private sendFrame(
    command: string,
    headers: StompHeaders = {},
    body = ''
  ): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    let frame = command + '\n';
    for (const [k, v] of Object.entries(headers)) {
      frame += `${k}:${v}\n`;
    }
    frame += '\n';
    if (body) frame += body;
    frame += '\0';

    this.ws.send(frame);
  }

  /** 发送 STOMP SUBSCRIBE 帧 */
  private sendStompSubscribe(topic: string): void {
    const dest = this.getDestinationForTopic(topic);
    if (!dest) return;

    this.sendFrame('SUBSCRIBE', {
      id: `sub-${topic}-${this.userId}`,
      destination: dest,
    });
    this.stompSubscribedTopics.add(topic);
  }

  /** 根据主题获取 STOMP 目标地址 */
  private getDestinationForTopic(topic: string): string {
    if (topic === 'chat' && this.userId) return `/topic/chat/${this.userId}`;
    if (topic === 'notification' && this.userId)
      return `/topic/notifications/${this.userId}`;
    return '';
  }

  /** 处理收到的消息 */
  private handleIncoming(
    data: string,
    connectResolve?: (value: void) => void
  ): void {
    const lines = data.split('\n');
    const headers: StompHeaders = {};
    let command = '';
    let body = '';
    let headerEnd = false;

    if (lines.length > 0) {
      command = lines[0].trim();
    }

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim() === '' || line.trim() === '\0') {
        headerEnd = true;
        continue;
      }
      if (!headerEnd) {
        const idx = line.indexOf(':');
        if (idx > 0) {
          headers[line.substring(0, idx).trim()] = line
            .substring(idx + 1)
            .trim();
        }
      } else {
        body += line;
      }
    }

    body = body.replace(/\0/g, '');

    if (command === 'CONNECTED') {
      if (this.connected) return;
      clearTimeout(this.handshake);
      this.rejectPending = undefined;
      this.connected = true;
      this.connectionState = 'connected';
      this.reconnectAttempt = 0;
      this.startHeartbeat(headers['heart-beat'] || '0,0');
      this.subscriptions.forEach((_handlers, topic) => {
        this.sendStompSubscribe(topic);
      });
      if (connectResolve) connectResolve();
      return;
    }

    if (
      command === 'MESSAGE' ||
      headers['content-type'] === 'application/json'
    ) {
      try {
        const message = JSON.parse(body);
        const destination = headers['destination'] || '';

        // 根据 destination 路由到对应的 topic
        let matchedTopic = '';
        if (destination.includes('/topic/chat/')) matchedTopic = 'chat';
        else if (destination.includes('/topic/notifications/'))
          matchedTopic = 'notification';

        if (matchedTopic) {
          const handlers = this.subscriptions.get(matchedTopic);
          if (handlers) {
            handlers.forEach((h) => {
              try {
                h(message);
              } catch (e) {
                logger.error('WebSocket 处理器异常:', e);
              }
            });
          }
        }
      } catch {
        // 解析失败，忽略
      }
    }
  }

  /** 自动重连（指数退避，最多 5 次） */
  private scheduleReconnect(): void {
    this.clearTimer();

    if (this.reconnectAttempt >= this.maxReconnectAttempts) {
      logger.error('WebSocket 重连已达上限，停止重连');
      return;
    }

    const delay = Math.min(
      this.baseDelay * Math.pow(2, this.reconnectAttempt) +
        Math.random() * 1000,
      30000
    );

    logger.log(
      `WebSocket 将在 ${Math.round(delay)}ms 后重连（第 ${this.reconnectAttempt + 1}/${this.maxReconnectAttempts} 次）`
    );

    this.timer = setTimeout(() => {
      this.reconnectAttempt++;
      this.connectionState = 'reconnecting';
      this.connect(this.userId, this.token)
        .then(() => {
          this.subscriptions
            .get('reconnected')
            ?.forEach((handler) => handler(null));
          this.reconnectAttempt = 0;
        })
        .catch((error) => logger.log('WebSocket 重连失败', error));
    }, delay);
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

/** 单例导出 */
export const wsManager = WebSocketManager.getInstance();

/** 向后兼容：保留旧的 wsService 导出 */
export const wsService = wsManager;

export default wsManager;
