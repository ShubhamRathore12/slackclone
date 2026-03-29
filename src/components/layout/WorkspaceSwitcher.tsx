'use client';
import { useAppStore } from '@/lib/store/app-store';
import { getInitials } from '@/lib/utils';
import { Plus } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export function WorkspaceSwitcher() {
  const { workspaces, currentWorkspace, setCurrentWorkspace } = useAppStore();

  return (
    <div className="flex flex-col items-center gap-2 py-3 w-14 bg-[#3d1040] min-h-screen border-r border-white/10">
      {workspaces.map((ws) => (
        <Tooltip key={ws.id}>
          <TooltipTrigger asChild>
            <button
              onClick={() => setCurrentWorkspace(ws)}
              className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold transition-all
                ${currentWorkspace?.id === ws.id
                  ? 'bg-white text-[#4A154B] rounded-xl'
                  : 'bg-white/20 text-white hover:bg-white/30 hover:rounded-xl'
                }`}
            >
              {ws.icon_url ? (
                <img src={ws.icon_url} alt={ws.name} className="w-full h-full object-cover rounded-inherit" />
              ) : (
                getInitials(ws.name)
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">{ws.name}</TooltipContent>
        </Tooltip>
      ))}
      <Tooltip>
        <TooltipTrigger asChild>
          <button className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/10 text-white hover:bg-white/20 hover:rounded-xl transition-all border border-dashed border-white/30">
            <Plus className="w-4 h-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">Add a workspace</TooltipContent>
      </Tooltip>
    </div>
  );
}
