// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { Drawer } from '../Drawer';
import { _resetLockCount } from '@/hooks/useBodyScrollLock';

describe('Drawer', () => {
  beforeEach(() => {
    _resetLockCount();
  });
  it('renders nothing when open=false', () => {
    const { container } = render(
      <Drawer open={false} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    expect(container.innerHTML).toBe('');
  });

  it('renders children when open=true', () => {
    const { getByText } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Drawer Content</div>
      </Drawer>
    );
    expect(getByText('Drawer Content')).toBeTruthy();
  });

  it('has role="dialog" and aria-modal="true"', () => {
    const { container } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog!.getAttribute('aria-modal')).toBe('true');
  });

  it('calls onClose when backdrop is clicked', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Drawer open={true} onClose={onClose}>
        <div>Content</div>
      </Drawer>
    );
    // Backdrop is the first child div with bg-foreground/20
    const backdrop = container.querySelector('.backdrop-blur-sm');
    fireEvent.click(backdrop!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose on Escape key', () => {
    const onClose = vi.fn();
    render(
      <Drawer open={true} onClose={onClose}>
        <div>Content</div>
      </Drawer>
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('locks body scroll when open', () => {
    const { unmount } = render(
      <Drawer open={true} onClose={() => {}}>
        <div>Content</div>
      </Drawer>
    );
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });
});
