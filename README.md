# Room Display

A small Next.js web app that shows live meeting room availability from Microsoft 365.

- **Lobby view** at `/`: every room as a card, coloured green (available), amber (starting within 15 min) or red (busy).
- **Door view** at `/room/<room-email>`: one room, full screen, for a tablet mounted outside the room. Shows the current status and the rest of today's bookings.

The browser never talks to Microsoft. The server holds the Graph credentials, calls `getSchedule` once per 30 s (cached), and every screen polls `/api/rooms`.

```
Tablet / TV browser  ──►  /api/rooms (this app)  ──►  Microsoft Graph
   polls every 30 s         client-credentials,         /places, getSchedule
                            30 s cache
```

## Run it locally

```powershell
npm install
npm run dev
```

Open http://localhost:3000. With no Azure settings it shows **sample data**, so you can try the UI before any setup.

## Connect to Microsoft 365

### 1. Register an app in Entra ID

1. Go to **Entra admin center → App registrations → New registration**. Name it something like `Room Display`. Single tenant, no redirect URI.
2. Note the **Application (client) ID** and **Directory (tenant) ID**.
3. **Certificates & secrets → New client secret**. Copy the value.
4. **API permissions → Add → Microsoft Graph → Application permissions**:
   - `Calendars.Read` (read the room calendars)
   - `Place.Read.All` (list rooms with names and capacity; optional if you set `ROOM_EMAILS`)
5. Click **Grant admin consent**.

### 2. Limit the app to room mailboxes only (strongly recommended)

`Calendars.Read` as an application permission can read **every** mailbox's calendar by default. Restrict it to the rooms with RBAC for Applications in Exchange Online:

```powershell
Connect-ExchangeOnline

# Scope that matches only room mailboxes
New-ManagementScope -Name "Room Mailboxes" -RecipientRestrictionFilter "RecipientTypeDetails -eq 'RoomMailbox'"

# Link the app (use its Enterprise Application object ID and app ID)
New-ServicePrincipal -AppId <client-id> -ObjectId <enterprise-app-object-id> -DisplayName "Room Display"
New-ManagementRoleAssignment -App <client-id> -Role "Application Calendars.Read" -CustomResourceScope "Room Mailboxes"
```

If you use this, you can **remove** the tenant-wide `Calendars.Read` permission from the app registration in step 1 so it only gets the scoped one. (The older `New-ApplicationAccessPolicy` approach also works but Microsoft is replacing it with RBAC for Applications.)

Check it:

```powershell
Test-ServicePrincipalAuthorization -Identity <client-id> -Resource boardroom@yourcompany.com
```

### 3. Configure the app

Copy `.env.example` to `.env.local` and fill in:

```
AZURE_TENANT_ID=...
AZURE_CLIENT_ID=...
AZURE_CLIENT_SECRET=...
# Optional: only show these rooms, in this order
ROOM_EMAILS=boardroom@yourcompany.com,orchid@yourcompany.com
```

Restart `npm run dev`. The "sample data" note at the bottom of the lobby disappears when live data is in use.

### Meeting titles show the organiser's name, or nothing

That's a room mailbox setting, not this app. By default Exchange replaces the subject with the organiser's name. To show real titles:

```powershell
Set-CalendarProcessing -Identity boardroom@yourcompany.com -DeleteSubject $false -AddOrganizerToSubject $false
```

This only affects new bookings. Private meetings always show as "Private meeting".

## Deploy

Any Node host works. On Azure App Service: create a Node 20+ Linux web app, set the environment variables in **Configuration**, then deploy with `npm run build` / `npm start`.

The app has no login. Put it behind your office network, Entra ID authentication on App Service ("Easy Auth"), or a VPN if room names and meeting titles shouldn't be public.

## Setting up the screens

- **Lobby TV:** open `/` in a full-screen browser.
- **Door tablet:** open `/room/boardroom@yourcompany.com`, then "Add to Home screen" in Chrome (it opens full screen), or use a kiosk browser such as Fully Kiosk Browser. Turn off screen sleep.

The page refreshes every 30 seconds, and right away when a sleeping tablet wakes. If the server can't be reached, the screen keeps showing the last data with a warning banner.

## Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` | — | Entra app credentials. If any is missing, sample data is used. |
| `ROOM_EMAILS` | all rooms | Comma-separated list of room mailboxes to show, in order. |
| `CACHE_SECONDS` | `30` | How long the server reuses a Graph result. |
| `MOCK_DATA` | `false` | Force sample data even when credentials are set. |
| `NEXT_PUBLIC_SITE_NAME` | `Meeting Rooms` | Lobby heading and page title. Needs a rebuild to change. |

## Code map

- `lib/graph.ts`: token, room list, `getSchedule` (20 rooms per call)
- `lib/status.ts`: free / starting soon / busy, merging back-to-back meetings
- `lib/rooms.ts`: caching, mock-vs-live switch
- `app/api/rooms/route.ts`: the JSON endpoint screens poll
- `components/Lobby.tsx`, `components/RoomView.tsx`: the two screens
