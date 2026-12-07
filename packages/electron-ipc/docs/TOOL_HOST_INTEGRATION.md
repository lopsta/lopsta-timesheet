# Integration mit @lopsta/tool-host

`@lopsta/tool-host` erzeugt Main-seitige `ToolJob`-Objekte. `@lopsta/electron-ipc` transportiert daraus ausgewählte fachliche Zustände an einen Renderer.

Beispiel:

```js
function forwardJob(job, webContents, publisher) {
    job.on('progress', payload => {
        void publisher.publish(webContents, {
            route: 'job.progress',
            streamId: job.jobId,
            correlationId: job.jobId,
            payload
        });
    });

    job.on('status', payload => {
        void publisher.publish(webContents, {
            route: 'job.status',
            streamId: job.jobId,
            correlationId: job.jobId,
            payload
        });
    });
}
```

Die App soll Roh-`stderr` nicht automatisch als Live-Event an die gesamte UI senden. Technische Logs bleiben Main-seitig abrufbar; strukturierte Zustände werden als Event veröffentlicht.
