# Caelune Website

A responsive, modern-minimalist web app for a private two-person memory space. Public landing page; sign-in required for private memories.

## Stack
- Next.js App Router + React + TypeScript
- Tailwind CSS
- Supabase Auth, Postgres, and Storage

## Requirements
- Node.js 20.9+ (Node 22 recommended)
- npm
- Existing Supabase project with the Caelune SQL migration already applied

## Run locally on Windows
1. Install Node.js LTS from https://nodejs.org/ if it is not installed.
2. Extract this folder somewhere convenient, for example `C:\Users\YourName\Projects\caelune-website`.
3. Open the folder in File Explorer. Click the address bar, type `cmd`, and press Enter.
4. Run:

   ```cmd
   npm install
   ```

5. Copy `.env.example` to `.env.local`.
6. Open `.env.local` and fill in your Supabase Project URL and Publishable key (or legacy anon key):

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```

7. Start the development website:

   ```cmd
   npm run dev
   ```

8. Open http://localhost:3000 in your browser.

## Supabase configuration
The project uses the existing schema in `supabase/migrations/001_initial_schema.sql` from the previous Caelune project. Do not rerun it if it was already applied successfully.

The website only uses the public/publishable (or legacy anon) key. Never place a `service_role` or secret key in `.env.local` or browser code.

If email confirmation is enabled in Supabase Auth, sign-up may require confirming the email before signing in. For local testing, add `http://localhost:3000` to Supabase Auth URL Configuration > Redirect URLs if you configure redirects later.

## Included in this first web milestone
- Public landing page with modern minimalist design
- Email/password sign-up and sign-in
- Private authenticated area
- Create a couple space / join with one-time invite code
- Generate partner invite code
- Create and list memories
- Create and list journal entries
- Navigation shells for Gallery, Memory Calendar, Memory Map, and Time Capsule

## Next milestones
- Private media uploads and gallery using the `couple-media` bucket
- Fully interactive calendar, memory map, and time capsules
- Profile/space settings and production deployment

## Security notes
- The public landing page does not expose memory content.
- Private data is queried only after authentication; Supabase RLS remains the authorization boundary.
- Only two members can join one space through the database trigger and invite RPC.
- The Time Capsule table policy continues to hide capsule content until its unlock time.
