'use client';
import { useState } from 'react';
import { useAppStore } from '@/lib/store/app-store';
import { createClient } from '@/lib/supabase/client';
import { slugify } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Hash, Lock } from 'lucide-react';

type Props = {
  open: boolean;
  onClose: () => void;
};

export function AddChannelModal({ open, onClose }: Props) {
  const { currentWorkspace, currentUser, addChannel } = useAppStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const supabase = createClient();

  async function handleCreate() {
    if (!name.trim() || !currentWorkspace || !currentUser) return;
    setLoading(true);
    setError('');
    try {
      const { data, error: err } = await supabase
        .from('channels')
        .insert({
          workspace_id: currentWorkspace.id,
          name: slugify(name),
          description: description || null,
          is_private: isPrivate,
          created_by: currentUser.id,
        })
        .select()
        .single();
      if (err) throw err;
      if (data) {
        addChannel(data);
        // Add creator as member
        await supabase
          .from('channel_members')
          .insert({ channel_id: data.id, user_id: currentUser.id });
      }
      setName('');
      setDescription('');
      setIsPrivate(false);
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a channel</DialogTitle>
          <DialogDescription>
            Channels are where conversations happen around a topic.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="text-sm text-white/70 mb-1.5 block">Name</label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                className="pl-8"
                placeholder="e.g. marketing"
                value={name}
                onChange={(e) => setName(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-white/70 mb-1.5 block">Description <span className="text-white/40">(optional)</span></label>
            <Input
              placeholder="What's this channel about?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm text-white/70 mb-1.5 block">Visibility</label>
            <div className="flex gap-2">
              <button
                onClick={() => setIsPrivate(false)}
                className={`flex-1 flex items-center gap-2 p-3 rounded-lg border transition-colors ${
                  !isPrivate ? 'border-white/40 bg-white/10' : 'border-white/10 hover:bg-white/5'
                }`}
              >
                <Hash className="w-4 h-4" />
                <div className="text-left">
                  <div className="text-sm font-medium">Public</div>
                  <div className="text-xs text-white/50">Anyone in workspace</div>
                </div>
              </button>
              <button
                onClick={() => setIsPrivate(true)}
                className={`flex-1 flex items-center gap-2 p-3 rounded-lg border transition-colors ${
                  isPrivate ? 'border-white/40 bg-white/10' : 'border-white/10 hover:bg-white/5'
                }`}
              >
                <Lock className="w-4 h-4" />
                <div className="text-left">
                  <div className="text-sm font-medium">Private</div>
                  <div className="text-xs text-white/50">Invite-only</div>
                </div>
              </button>
            </div>
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <div className="flex gap-2 justify-end pt-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!name.trim() || loading}>
              {loading ? 'Creating…' : 'Create Channel'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
