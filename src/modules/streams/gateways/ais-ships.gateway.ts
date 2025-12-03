import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ConfigService } from '@nestjs/config';
import WebSocket from 'ws';
import { Env } from '@/config/env';

interface AisSubscription {
  bbox?: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
  mmsi?: string[];
}

interface AisMessage {
  MessageType: string;
  Message: {
    PositionReport?: {
      Mmsi: number;
      NavigationalStatus: number;
      Longitude: number;
      Latitude: number;
      Cog: number;
      Sog: number;
      Heading: number;
      Timestamp: string;
    };
    ShipStaticData?: {
      Mmsi: number;
      Name: string;
      CallSign: string;
      ImoNumber: number;
      ShipType: number;
      Destination: string;
    };
  };
  MetaData: {
    MMSI: number;
    ShipName: string;
    time_utc: string;
  };
}

@WebSocketGateway({
  namespace: '/streams/ais',
  cors: {
    origin: '*',
  },
})
export class AisShipsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AisShipsGateway.name);
  private aisStreamSocket: WebSocket | null = null;
  private clientSubscriptions: Map<string, AisSubscription> = new Map();
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 5;
  private readonly reconnectDelay = 5000;

  constructor(private readonly configService: ConfigService<Env, true>) {}

  afterInit() {
    this.logger.log('AIS Ships WebSocket Gateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);

    // Start upstream connection if this is the first client
    if (this.clientSubscriptions.size === 0) {
      this.connectToAisStream();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.clientSubscriptions.delete(client.id);

    // Close upstream connection if no clients
    if (this.clientSubscriptions.size === 0) {
      this.disconnectFromAisStream();
    }
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() subscription: AisSubscription,
  ) {
    this.logger.log(`Client ${client.id} subscribed with: ${JSON.stringify(subscription)}`);
    this.clientSubscriptions.set(client.id, subscription);

    // Send subscription to upstream if connected
    if (this.aisStreamSocket?.readyState === WebSocket.OPEN) {
      this.sendUpstreamSubscription();
    }

    return { status: 'subscribed', subscription };
  }

  @SubscribeMessage('unsubscribe')
  handleUnsubscribe(@ConnectedSocket() client: Socket) {
    this.logger.log(`Client ${client.id} unsubscribed`);
    this.clientSubscriptions.delete(client.id);
    return { status: 'unsubscribed' };
  }

  private connectToAisStream() {
    const apiKey = this.configService.get('AIS_STREAM_API_KEY', { infer: true });
    if (!apiKey) {
      this.logger.warn('AIS_STREAM_API_KEY not configured, skipping upstream connection');
      return;
    }

    this.logger.log('Connecting to AISStream.io...');

    this.aisStreamSocket = new WebSocket('wss://stream.aisstream.io/v0/stream');

    this.aisStreamSocket.on('open', () => {
      this.logger.log('Connected to AISStream.io');
      this.reconnectAttempts = 0;
      this.sendUpstreamSubscription();
    });

    this.aisStreamSocket.on('message', (data: WebSocket.Data) => {
      try {
        const message: AisMessage = JSON.parse(data.toString());
        this.broadcastToClients(message);
      } catch (error) {
        this.logger.error(`Failed to parse AIS message: ${error}`);
      }
    });

    this.aisStreamSocket.on('error', (error) => {
      this.logger.error(`AISStream error: ${error}`);
    });

    this.aisStreamSocket.on('close', () => {
      this.logger.warn('Disconnected from AISStream.io');
      this.scheduleReconnect();
    });
  }

  private disconnectFromAisStream() {
    if (this.aisStreamSocket) {
      this.aisStreamSocket.close();
      this.aisStreamSocket = null;
      this.logger.log('Disconnected from AISStream.io');
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.logger.error('Max reconnect attempts reached, giving up');
      return;
    }

    if (this.clientSubscriptions.size === 0) {
      this.logger.log('No clients connected, skipping reconnect');
      return;
    }

    this.reconnectAttempts++;
    this.logger.log(
      `Scheduling reconnect attempt ${this.reconnectAttempts} in ${this.reconnectDelay}ms`,
    );

    setTimeout(() => {
      this.connectToAisStream();
    }, this.reconnectDelay);
  }

  private sendUpstreamSubscription() {
    if (!this.aisStreamSocket || this.aisStreamSocket.readyState !== WebSocket.OPEN) {
      return;
    }

    const apiKey = this.configService.get('AIS_STREAM_API_KEY', { infer: true });

    // Merge all client bboxes into one subscription
    const allBboxes: [number, number, number, number][] = [];
    const allMmsi: number[] = [];

    this.clientSubscriptions.forEach((sub) => {
      if (sub.bbox) {
        allBboxes.push(sub.bbox);
      }
      if (sub.mmsi) {
        allMmsi.push(...sub.mmsi.map((m) => parseInt(m, 10)));
      }
    });

    const subscription: Record<string, unknown> = {
      APIKey: apiKey,
      BoundingBoxes: allBboxes.length > 0 ? allBboxes : undefined,
      FiltersShipMMSI: allMmsi.length > 0 ? allMmsi : undefined,
    };

    this.aisStreamSocket.send(JSON.stringify(subscription));
    this.logger.debug(`Sent upstream subscription: ${JSON.stringify(subscription)}`);
  }

  private broadcastToClients(message: AisMessage) {
    const position = message.Message?.PositionReport;
    if (!position) return;

    // Convert to GeoJSON feature
    const feature = {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [position.Longitude, position.Latitude],
      },
      properties: {
        mmsi: position.Mmsi,
        name: message.MetaData.ShipName,
        cog: position.Cog,
        sog: position.Sog,
        heading: position.Heading,
        navStatus: position.NavigationalStatus,
        timestamp: message.MetaData.time_utc,
      },
    };

    // Broadcast to all clients (filter by bbox if needed)
    this.clientSubscriptions.forEach((subscription, clientId) => {
      if (this.matchesSubscription(position, subscription)) {
        this.server.to(clientId).emit('ship', feature);
      }
    });
  }

  private matchesSubscription(
    position: { Longitude: number; Latitude: number; Mmsi: number },
    subscription: AisSubscription,
  ): boolean {
    // Check bbox
    if (subscription.bbox) {
      const [minLon, minLat, maxLon, maxLat] = subscription.bbox;
      if (
        position.Longitude < minLon ||
        position.Longitude > maxLon ||
        position.Latitude < minLat ||
        position.Latitude > maxLat
      ) {
        return false;
      }
    }

    // Check MMSI filter
    if (subscription.mmsi && subscription.mmsi.length > 0) {
      if (!subscription.mmsi.includes(position.Mmsi.toString())) {
        return false;
      }
    }

    return true;
  }
}
