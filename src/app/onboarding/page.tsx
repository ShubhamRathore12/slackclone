'use client';
export const dynamic = 'force-dynamic';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { slugify } from '@/lib/utils';

export default function OnboardingPage() {
  const router = useRouter();
  const [workspaceName, setWorkspaceName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const supabase = createClient();

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!workspaceName.trim()) return;
    setLoading(true);
    setError('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }

      // Create workspace
      const { data: workspace, error: wsErr } = await supabase
        .from('workspaces')
        .insert({ name: workspaceName, slug: slugify(workspaceName), owner_id: user.id })
        .select()
        .single();
      if (wsErr) throw wsErr;

      // Add owner as member
      await supabase.from('workspace_members').insert({
        workspace_id: workspace.id,
        user_id: user.id,
        role: 'owner',
      });

      // Create default channels
      const { data: general } = await supabase
        .from('channels')
        .insert([
          { workspace_id: workspace.id, name: 'general', description: 'Company-wide announcements and work-based matters', created_by: user.id },
          { workspace_id: workspace.id, name: 'random', description: 'A place for non-work-related flimflam', created_by: user.id },
        ])
        .select();

      if (general && general[0]) {
        await supabase.from('channel_members').insert([
          { channel_id: general[0].id, user_id: user.id },
          { channel_id: general[1].id, user_id: user.id },
        ]);
        router.push(`/${workspace.id}/${general[0].id}`);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#1a1d21] flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 bg-[#4A154B] rounded-2xl mb-6">
          <svg viewBox="0 0 54 54" className="w-8 h-8" fill="white">
            <path d="M19.712.133a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386h5.376V5.52A5.381 5.381 0 0 0 19.712.133m0 14.365H5.376A5.381 5.381 0 0 0 0 19.884a5.381 5.381 0 0 0 5.376 5.387h14.336a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386" />
            <path d="M53.76 19.884a5.381 5.381 0 0 0-5.376-5.386 5.381 5.381 0 0 0-5.376 5.386v5.387h5.376a5.381 5.381 0 0 0 5.376-5.387m-14.336 0V5.52A5.381 5.381 0 0 0 34.048.133a5.381 5.381 0 0 0-5.376 5.387v14.364a5.381 5.381 0 0 0 5.376 5.387 5.381 5.381 0 0 0 5.376-5.387" />
            <path d="M34.048 54a5.381 5.381 0 0 0 5.376-5.387 5.381 5.381 0 0 0-5.376-5.386h-5.376v5.386A5.381 5.381 0 0 0 34.048 54m0-14.365h14.336a5.381 5.381 0 0 0 5.376-5.386 5.381 5.381 0 0 0-5.376-5.387H34.048a5.381 5.381 0 0 0-5.376 5.387 5.381 5.381 0 0 0 5.376 5.386" />
            <path d="M0 34.249a5.381 5.381 0 0 0 5.376 5.386 5.381 5.381 0 0 0 5.376-5.386v-5.387H5.376A5.381 5.381 0 0 0 0 34.249m14.336 0v14.364A5.381 5.381 0 0 0 19.712 54a5.381 5.381 0 0 0 5.376-5.387V34.249a5.381 5.381 0 0 0-5.376-5.387 5.381 5.381 0 0 0-5.376 5.387" />
          </svg>
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">What's the name of your company?</h1>
        <p className="text-white/50 mb-8">This will be the name of your Slack workspace — choose something your team will recognize.</p>

        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            className="text-center text-lg h-12"
            placeholder="Acme Corp"
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            required
          />
          <p className="text-xs text-white/30">
            Your URL will be: <span className="text-white/50">{slugify(workspaceName) || 'your-workspace'}.slack.com</span>
          </p>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <Button type="submit" className="w-full h-11 text-base" disabled={!workspaceName.trim() || loading}>
            {loading ? 'Creating workspace…' : 'Create workspace →'}
          </Button>
        </form>
      </div>
    </div>
  );
}
