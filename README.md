# Kongsi

A modern web-based group expense sharing application designed for Malaysian users. Helps friends, families, colleagues, and communities manage shared expenses, track balances, and settle debts easily.

## Features

- **Authentication** — Email/password sign up, sign in, email verification, password reset
- **Groups** — Create and manage groups with members, roles, and activity feeds
- **Expenses** — Track shared expenses with multiple split methods (equal, custom, percentage, shares)
- **Settlements** — Record payments via cash, bank transfer, DuitNow, Touch 'n Go eWallet
- **Notifications** — In-app notifications for group invites, new expenses, settlements, and comments
- **Search** — Global search across groups and expenses (keyboard shortcut: `/`)
- **Receipt Upload** — Attach receipt images to expenses (Supabase Storage)
- **Activity Feed** — Chronological history of all group actions
- **Settings** — Profile management, avatar upload, password change, account deletion

## Technology Stack

| Layer      | Technology                                                   |
| ---------- | ------------------------------------------------------------ |
| Frontend   | React 19, TypeScript 6, Vite 8, TailwindCSS 4               |
| State      | Zustand, TanStack Query                                      |
| Forms      | React Hook Form, Zod                                         |
| Routing    | React Router 7                                               |
| Backend    | Supabase (PostgreSQL, Auth, Storage)                         |
| Deployment | Vercel                                                       |

## Folder Structure

```
src/
├── app/                  # App entry, global CSS
├── components/           # Shared components (UI library, search, error boundary)
│   └── ui/               # Button, Input, Card, Modal, Avatar, Badge, etc.
├── features/             # Feature modules
│   ├── auth/             # Sign in, sign up, forgot/reset password
│   ├── dashboard/        # Dashboard page
│   ├── groups/           # Groups list, detail, members, activity
│   ├── expenses/         # Add expense modal, comments
│   ├── settlements/      # Record settlement modal
│   ├── notifications/    # Notifications page
│   ├── settings/         # Settings page
│   └── activity/         # Recent activity page
├── hooks/                # Custom React hooks
├── layouts/              # AppLayout, AuthGuard, Sidebar, TopNav
├── lib/                  # Libraries and utilities
│   ├── supabase/         # Supabase client
│   └── utils/            # cn, formatCurrency, formatDate, etc.
├── routes/               # Router configuration with lazy loading
├── services/             # Service layer (auth, groups, expenses, settlements, notifications)
├── stores/               # Zustand stores (auth, UI)
└── types/                # TypeScript type definitions
```

## Local Development

### Prerequisites

- Node.js 20+
- npm 10+
- A [Supabase](https://supabase.com) project

### Setup

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd kongsi
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` and fill in your Supabase credentials:

   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

4. **Run database migrations**

   In your Supabase project SQL Editor, run the contents of:

   ```
   supabase/migrations/001_initial_schema.sql
   ```

   This creates all tables, RLS policies, triggers, indexes, and storage buckets.

5. **Start the development server**

   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:5173`.

## Connecting Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to **Settings > API** to find your project URL and anon key
3. Go to **SQL Editor** and run the migration file (`supabase/migrations/001_initial_schema.sql`)
4. Go to **Authentication > Settings** and configure:
   - Enable email confirmations
   - Set the site URL to your deployment URL
   - Add redirect URLs for password reset (`https://your-domain.com/reset-password`)
5. Go to **Storage** and verify the `receipts` and `avatars` buckets were created

## Available Scripts

| Command          | Description                    |
| ---------------- | ------------------------------ |
| `npm run dev`    | Start development server       |
| `npm run build`  | Type-check and build for production |
| `npm run preview`| Preview production build       |
| `npm run lint`   | Run linter                     |
| `npm run format` | Format code with Prettier      |

## Deployment to Vercel

1. Push the repository to GitHub
2. Import the project in [Vercel](https://vercel.com)
3. Add environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy — Vercel will automatically run `npm run build`

The included `vercel.json` handles client-side routing rewrites.

## Database Migrations

The migration file at `supabase/migrations/001_initial_schema.sql` creates:

- **Tables**: profiles, groups, group_members, categories, expenses, expense_splits, payments, expense_comments, activity_logs, notifications
- **Default categories**: Food, Transport, Accommodation, Entertainment, Shopping, Sports, Bills, Travel, Others
- **RLS policies**: Row-level security on every table ensuring users only access their own data
- **Triggers**: Auto-create profiles on signup, auto-update `updated_at` timestamps
- **Indexes**: Performance indexes on frequently queried columns
- **Storage buckets**: `receipts` (private) and `avatars` (public)

## Architecture Decisions

- **Feature-based structure** — Code is organized by feature, not by type
- **Service layer** — All Supabase queries go through dedicated services, never called directly from components
- **Lazy loading** — All route pages are lazily loaded for optimal bundle splitting
- **Optimistic updates** — TanStack Query handles caching and invalidation
- **Loading skeletons** — Skeleton components used instead of spinners
- **Type safety** — Strict TypeScript throughout with Zod validation on forms
