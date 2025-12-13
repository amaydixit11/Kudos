# Kudos Frontend

Modern web application for the Kudos token-based social media platform, built with Next.js 16 and React 19.

## 🚀 Features

- ✅ **Phone Authentication** — OTP-based login flow
- ✅ **Profile Management** — Create and edit user profiles
- ✅ **Content Feed** — MLFQ-based post discovery
- ✅ **Token Economy UI** — Spend tokens, view balance, transaction history
- ✅ **Dark Theme** — Modern violet/purple accent design
- ✅ **Responsive Design** — Mobile-first approach
- ✅ **Real-time Updates** — React Query for data fetching

## 🛠️ Tech Stack

| Technology | Purpose |
|------------|---------|
| **Next.js 16** | React framework with App Router |
| **React 19** | UI library |
| **TypeScript** | Type safety |
| **TailwindCSS 4** | Styling |
| **Radix UI** | Headless UI components |
| **React Query** | Data fetching & caching |
| **Zustand** | State management |
| **React Hook Form** | Form handling |
| **Zod** | Schema validation |
| **Lucide React** | Icons |

## 📁 Project Structure

```
frontend/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/            # Auth pages (login, onboarding)
│   │   │   ├── login/
│   │   │   └── onboarding/
│   │   ├── (main)/            # Main app pages
│   │   │   ├── feed/
│   │   │   ├── profile/
│   │   │   ├── post/
│   │   │   └── settings/
│   │   ├── globals.css         # Global styles
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx            # Landing page
│   │   └── providers.tsx       # Context providers
│   ├── components/
│   │   ├── ui/                 # Radix UI components
│   │   ├── posts/              # Post-related components
│   │   ├── comments/           # Comment components
│   │   ├── profile/            # Profile components
│   │   └── layout/             # Layout components
│   ├── lib/
│   │   ├── api/                # API client functions
│   │   ├── hooks/              # Custom React hooks
│   │   ├── queries/            # React Query hooks
│   │   ├── stores/             # Zustand stores
│   │   └── utils/              # Utility functions
│   ├── hooks/                  # Root-level hooks
│   ├── styles/                 # Additional styles
│   └── types/                  # TypeScript types
├── public/                     # Static assets
├── components.json             # shadcn/ui config
├── tailwind.config.ts          # Tailwind config
├── next.config.mjs             # Next.js config
└── package.json
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Running backend services (or API Gateway at localhost:8080)

### Installation

```bash
# 1. Navigate to frontend directory
cd frontend

# 2. Install dependencies
npm install

# 3. Run development server
npm run dev
```

App runs on `http://localhost:3000`

### Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

---

## 🎨 Design System

### Color Palette

The app uses a dark theme with violet/purple accents:

```css
/* Primary Colors */
--primary: hsl(275 100% 60%)       /* Vibrant purple */
--primary-hover: hsl(275 100% 55%)
--primary-glow: rgba(155, 89, 255, 0.2)

/* Background */
--background: hsl(270 15% 5%)      /* Near-black purple */
--card: hsl(270 12% 10%)           /* Card background */

/* Accent Colors */
--accent-purple: hsl(280 80% 55%)
--accent-pink: hsl(320 85% 55%)
--accent-cyan: hsl(185 80% 55%)
--accent-gold: hsl(40 85% 55%)

/* Semantic Colors */
--success: hsl(150 70% 45%)
--warning: hsl(45 90% 50%)
--destructive: hsl(0 75% 55%)
```

### Typography

```css
/* Font Family */
font-family: Inter, system-ui, sans-serif;

/* Heading Sizes */
h1: 2.5rem (40px)
h2: 2rem (32px)
h3: 1.5rem (24px)
h4: 1.25rem (20px)
```

### Components

Built on Radix UI primitives with custom styling:
- Button, Input, Textarea
- Dialog, Sheet, Popover
- Tabs, Accordion
- Toast notifications
- Avatar, Badge, Card
- And more...

---

## 📱 Pages

### Authentication Flow

```
┌───────────────┐     ┌───────────────┐     ┌───────────────┐
│    Landing    │────▶│     Login     │────▶│  Onboarding   │
│    Page       │     │  (OTP Entry)  │     │ (Profile Setup)│
└───────────────┘     └───────────────┘     └───────────────┘
                                                    │
                                                    ▼
                                            ┌───────────────┐
                                            │   Main Feed   │
                                            └───────────────┘
```

### Main App Routes

| Route | Page | Description |
|-------|------|-------------|
| `/` | Landing | Marketing/intro page |
| `/login` | Login | Phone number + OTP |
| `/onboarding` | Onboarding | Profile creation |
| `/feed` | Feed | Main content feed |
| `/profile/[username]` | Profile | User profile view |
| `/profile/me` | My Profile | Own profile |
| `/post/[id]` | Post Detail | Single post view |
| `/settings` | Settings | Account settings |

---

## 🔗 API Integration

### API Client

```typescript
// lib/api/client.ts
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

export const apiClient = {
  get: async (path: string) => {
    const token = getAuthToken();
    const response = await fetch(`${API_URL}${path}`, {
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
      },
    });
    return response.json();
  },
  // post, patch, delete...
};
```

### React Query Hooks

```typescript
// lib/queries/posts.ts
export function usePosts(options?: FeedOptions) {
  return useQuery({
    queryKey: ['posts', options],
    queryFn: () => fetchPosts(options),
    staleTime: 60 * 1000, // 1 minute
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: createPost,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}
```

### Zustand Stores

```typescript
// lib/stores/auth.ts
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  
  login: (user, token) => set({ user, token, isAuthenticated: true }),
  logout: () => set({ user: null, token: null, isAuthenticated: false }),
}));
```

---

## 🪙 Token Economy UI

### Spending Tokens

```tsx
// components/posts/TokenSpendButton.tsx
function TokenSpendButton({ postId }: Props) {
  const [amount, setAmount] = useState(1);
  const spend = useSpendTokens();
  
  return (
    <div className="flex items-center gap-2">
      <Slider
        min={1}
        max={10}
        value={[amount]}
        onValueChange={([v]) => setAmount(v)}
      />
      <Button onClick={() => spend.mutate({ postId, amount })}>
        Spend {amount} tokens
      </Button>
    </div>
  );
}
```

### Balance Display

```tsx
// components/layout/TokenBalance.tsx
function TokenBalance() {
  const { data: balance } = useTokenBalance();
  
  return (
    <div className="flex items-center gap-2">
      <Coins className="h-5 w-5 text-yellow-400" />
      <span className="font-bold">{balance?.token_balance}</span>
    </div>
  );
}
```

---

## 🎯 Key Components

### Post Card

```tsx
<PostCard
  post={post}
  showAuthor
  showTokenMetrics
  onSpend={(amount) => spendTokens(post.id, amount)}
/>
```

Displays:
- Author info (avatar, username)
- Post content
- Token metrics (total tokens, unique spenders)
- Comment count
- Queue level indicator
- Spend button with slider

### Feed

```tsx
<Feed
  type="global" | "personalized" | "trending"
  queueLevels={[0, 1]}
  limit={20}
/>
```

Features:
- Infinite scroll
- Pull to refresh
- Empty state handling
- Loading skeletons

### Profile

```tsx
<ProfileCard
  user={user}
  isOwnProfile={isOwn}
  onEditProfile={() => setEditing(true)}
/>
```

Shows:
- Avatar with upload capability
- Display name and username
- Bio
- Token stats (balance, earned, spent)
- Post count, follower count

---

## 🧪 Development

### Environment Variables

Create `.env.local`:

```bash
# API
NEXT_PUBLIC_API_URL=http://localhost:8080

# Optional
NEXT_PUBLIC_ENV=development
```

### Adding New Pages

1. Create folder in `src/app/(main)/`
2. Add `page.tsx` with component
3. Update any navigation components

### Adding New Components

1. Create in `src/components/`
2. Export from appropriate index file
3. Add to Storybook if applicable (future)

### API Integration Pattern

```typescript
// 1. Create API function in lib/api/
export async function createPost(data: CreatePostInput) {
  return apiClient.post('/api/v1/posts', data);
}

// 2. Create React Query hook in lib/queries/
export function useCreatePost() {
  return useMutation({
    mutationFn: createPost,
    // ...options
  });
}

// 3. Use in component
function CreatePostForm() {
  const create = useCreatePost();
  
  const onSubmit = (data: FormData) => {
    create.mutate(data);
  };
  
  return <form onSubmit={handleSubmit(onSubmit)}>...</form>;
}
```

---

## 🏗️ Building for Production

```bash
# Build
npm run build

# Start production server
npm run start
```

### Output

Next.js generates optimized static and server-rendered pages in `.next/` directory.

### Performance Optimizations

- Automatic code splitting
- Image optimization with `next/image`
- Font optimization
- Route prefetching
- Static generation where possible

---

## 🐛 Troubleshooting

### "Failed to fetch" Errors

1. Check API Gateway is running at `localhost:8080`
2. Verify CORS is configured correctly
3. Check browser network tab for actual error

### Authentication Issues

1. Clear localStorage: `localStorage.clear()`
2. Check token expiration
3. Verify API Gateway is forwarding auth headers

### Styling Not Loading

1. Check Tailwind is processing correctly
2. Verify `globals.css` is imported in layout
3. Clear `.next` cache: `rm -rf .next && npm run dev`

### Hydration Errors

Common in development. Usually caused by:
- Browser extensions modifying DOM
- Date/time rendering differences
- Client-only data in initial render

Solution: Use `suppressHydrationWarning` or ensure consistent rendering.

---

## 📊 Project Status

### Completed ✅

- [x] Authentication flow (login, OTP, logout)
- [x] Profile creation and editing
- [x] Avatar upload
- [x] Post feed display
- [x] Token balance display
- [x] Token spending UI
- [x] Comment system
- [x] Dark theme with animations

### In Progress 🔄

- [ ] Following feed
- [ ] User search
- [ ] Notifications
- [ ] Settings page

### Planned 📋

- [ ] PWA support
- [ ] Push notifications
- [ ] Offline mode
- [ ] Accessibility improvements
- [ ] Performance optimization

---

## 📝 Contributing

1. Follow the existing code style
2. Use TypeScript strictly
3. Write meaningful component names
4. Keep components small and focused
5. Use React Query for data fetching
6. Test your changes before committing

---

## 📄 License

MIT License - See LICENSE file in project root.
