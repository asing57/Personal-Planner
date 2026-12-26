import { Injectable, signal } from '@angular/core';
import { LifeKind } from './life-store';

export type EditTarget =
  | { kind: 'tasks' | 'events' | 'expenses' | 'bills'; id: string }
  /** Without an id, a new one is made. */
  | { kind: 'habits' | 'goals'; id: string | null }
  | { kind: 'pay' }
  | { kind: 'life'; list: LifeKind; id: string | null }
  | { kind: 'holding'; id: string | null }
  /** Money in or out of what is owned, if known already of which. */
  | { kind: 'move'; holdingId: string | null };

/** Which thing is open for editing. Any screen can open one; the shell shows the dialog. */
@Injectable({ providedIn: 'root' })
export class Editor {
  readonly target = signal<EditTarget | null>(null);
  open(target: EditTarget): void {
    this.target.set(target);
  }
  close(): void {
    this.target.set(null);
  }
}
