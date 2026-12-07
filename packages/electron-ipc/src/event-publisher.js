import { IPC_CHANNEL, DEFAULT_MAX_MESSAGE_BYTES } from './constants.js';
import { assertOutgoingEvent, createEventMessage } from './message.js';

export class EventPublisher {
    #eventRegistry;
    #trustedRenderers;
    #channel;
    #maxMessageBytes;
    #sequences = new Map();

    constructor({ eventRegistry, trustedRenderers, channel = IPC_CHANNEL, maxMessageBytes = DEFAULT_MAX_MESSAGE_BYTES }) {
        if (!eventRegistry) throw new TypeError('eventRegistry is required.');
        if (!trustedRenderers) throw new TypeError('trustedRenderers is required.');
        this.#eventRegistry = eventRegistry;
        this.#trustedRenderers = trustedRenderers;
        this.#channel = channel;
        this.#maxMessageBytes = maxMessageBytes;
    }

    async publish(webContents, { route, payload = null, options = {}, streamId = null, correlationId = null, eventId = null, occurredAt = null }) {
        const target = this.#trustedRenderers.assertTarget(webContents);
        await this.#eventRegistry.assertPublishable(route, payload, { route, payload, options, target, streamId, correlationId });
        const sequence = streamId === null ? null : this.#nextSequence(target.senderId, streamId);
        const message = createEventMessage({ route, payload, options, streamId, sequence, correlationId, eventId, occurredAt });
        // createEventMessage performs base validation; enforce configured limit here as well.
        assertOutgoingEvent(message, { maxBytes: this.#maxMessageBytes });
        webContents.send(this.#channel, message);
        return message;
    }

    async broadcast(webContentsList, event) {
        const results = [];
        for (const webContents of webContentsList) results.push(await this.publish(webContents, event));
        return results;
    }

    resetStream(streamId, webContentsOrId = null) {
        if (webContentsOrId === null) {
            for (const key of [...this.#sequences.keys()]) if (key.endsWith(`:${streamId}`)) this.#sequences.delete(key);
            return;
        }
        const id = typeof webContentsOrId === 'number' ? webContentsOrId : webContentsOrId?.id;
        this.#sequences.delete(`${id}:${streamId}`);
    }

    #nextSequence(targetId, streamId) {
        const key = `${targetId}:${streamId}`;
        const next = (this.#sequences.get(key) ?? 0) + 1;
        this.#sequences.set(key, next);
        return next;
    }
}
