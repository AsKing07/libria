import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { BookCover } from './book-cover';

describe('BookCover', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BookCover] }).compileComponents();
  });

  it('keeps the title fallback visible until a lazy image loads', () => {
    const fixture = TestBed.createComponent(BookCover);
    fixture.componentRef.setInput('src', 'cover.jpg');
    fixture.componentRef.setInput('title', 'Example title');
    fixture.componentRef.setInput('alt', 'Example cover');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    let image = host.querySelector('img')!;
    expect(image.getAttribute('loading')).toBe('lazy');
    expect(image.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('.fallback')?.textContent).toContain('Example title');

    image.dispatchEvent(new Event('load'));
    fixture.detectChanges();
    image = host.querySelector('img')!;
    expect(image.getAttribute('aria-hidden')).toBeNull();
    expect(host.querySelector('.fallback')).toBeNull();

    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('.fallback')?.textContent).toContain('Example title');
  });
});
