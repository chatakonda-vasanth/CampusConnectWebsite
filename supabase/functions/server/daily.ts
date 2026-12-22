export type CallMode = "voice" | "video"

export type DailyRoom = {
  room_name: string
  mode: CallMode
  capacity: number
  expires_at: string
  ready: boolean
}

export function createDailyClient(apiKey: string, fetcher: typeof fetch) {
  function request(path: string, method: string, body?: object) {
    return fetcher(`https://api.daily.co/v1/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8_000),
    })
  }

  const roomPath = (room: string) => `rooms/${encodeURIComponent(room)}`

  return {
    async ensureRoom(room: DailyRoom) {
      let result = room.ready
        ? await request(roomPath(room.room_name), "GET")
        : await request("rooms", "POST", {
            name: room.room_name,
            privacy: "private",
            properties: {
              exp: Math.floor(Date.parse(room.expires_at) / 1000),
              eject_at_room_exp: true,
              max_participants: room.capacity,
              enable_recording: null,
              enable_screenshare: false,
              start_video_off: room.mode === "voice",
            },
          })
      // Two authenticated teammates may provision the same reservation.
      if (!result.ok && !room.ready && [400, 409].includes(result.status)) {
        result = await request(roomPath(room.room_name), "GET")
      }
      if (!result.ok) throw new Error("Unable to provision Daily room")
      const roomData = await result.json()
      const url = new URL(roomData.url)
      if (
        roomData.privacy !== "private" ||
        url.protocol !== "https:" ||
        !url.hostname.endsWith(".daily.co") ||
        url.pathname !== `/${room.room_name}` ||
        url.username || url.password || url.search || url.hash || url.port
      ) {
        throw new Error("Unexpected Daily room configuration")
      }
      return url.href
    },
    async token(room: DailyRoom, viewer: { id: string; name: string }, owner: boolean) {
      const result = await request("meeting-tokens", "POST", {
        properties: {
          room_name: room.room_name,
          user_id: viewer.id,
          user_name: viewer.name,
          is_owner: owner,
          enable_recording_ui: false,
          exp: Math.min(
            Math.floor(Date.now() / 1000) + 900,
            Math.floor(Date.parse(room.expires_at) / 1000),
          ),
          start_video_off: room.mode === "voice",
          ...(room.mode === "voice" ? { permissions: { canSend: ["audio"] } } : {}),
        },
      })
      if (!result.ok) throw new Error("Unable to create Daily meeting token")
      const { token } = await result.json()
      if (typeof token !== "string" || !token) throw new Error("Missing meeting token")
      return token
    },
    async remove(room: string) {
      const result = await request(roomPath(room), "DELETE")
      if (!result.ok && result.status !== 404) throw new Error("Unable to delete Daily room")
    },
  }
}
