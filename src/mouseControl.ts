import { mouse, Point, Button } from '@nut-tree-fork/nut-js';
import { screen } from 'electron';

export interface Resolution {
  width: number;
  height: number;
}

// Constants for scaling targets
const MAX_SCALING_TARGETS = {
  XGA: { width: 1024, height: 768 },    // 4:3
  WXGA: { width: 1280, height: 800 },   // 16:10
  FWXGA: { width: 1366, height: 768 }   // ~16:9
} as const;

// We'll use FWXGA as our target resolution for Claude
const SCALE_DESTINATION = MAX_SCALING_TARGETS.FWXGA;

export class MouseControl {
  private currentResolution: Resolution;

  constructor() {
    // Initialize with default resolution that will be updated when initialize is called
    this.currentResolution = SCALE_DESTINATION;
  }

  /**
   * Initialize the mouse control with actual screen dimensions
   * This should be called after Electron app is ready
   */
  initialize(): void {
    const primaryDisplay = screen.getPrimaryDisplay();
    this.currentResolution = {
      width: primaryDisplay.size.width,
      height: primaryDisplay.size.height
    };
  }

  /**
   * Maps coordinates from AI space (Claude's resolution) to actual screen space
   */
  private mapFromAiSpace(x: number, y: number): { x: number; y: number } {
    return {
      x: Math.round((x * this.currentResolution.width) / SCALE_DESTINATION.width),
      y: Math.round((y * this.currentResolution.height) / SCALE_DESTINATION.height)
    };
  }

  /**
   * Maps coordinates from screen space to AI space
   */
  private mapToAiSpace(x: number, y: number): { x: number; y: number } {
    return {
      x: Math.round((x * SCALE_DESTINATION.width) / this.currentResolution.width),
      y: Math.round((y * SCALE_DESTINATION.height) / this.currentResolution.height)
    };
  }

  /**
   * Moves the mouse to specified coordinates
   */
  async moveTo(x: number, y: number): Promise<void> {
    const mappedCoords = this.mapFromAiSpace(x, y);
    await mouse.setPosition(new Point(mappedCoords.x, mappedCoords.y));
  }

  /**
   * Performs a left click at current position
   */
  async leftClick(): Promise<void> {
    await mouse.leftClick();
  }

  /**
   * Performs a right click at current position
   */
  async rightClick(): Promise<void> {
    await mouse.rightClick();
  }

  /**
   * Performs a middle click at current position
   */
  async middleClick(): Promise<void> {
    await mouse.click(Button.MIDDLE);
  }

  /**
   * Performs a double click at current position
   */
  async doubleClick(): Promise<void> {
    await mouse.doubleClick(Button.LEFT);
  }

  /**
   * Performs a drag operation from current position to specified coordinates
   */
  async dragTo(x: number, y: number): Promise<void> {
    const currentPosition = await mouse.getPosition();
    const mappedCoords = this.mapFromAiSpace(x, y);
    await mouse.drag([currentPosition, new Point(mappedCoords.x, mappedCoords.y)]);
  }

  /**
   * Gets current cursor position in AI space coordinates
   */
  async getCurrentPosition(): Promise<{ x: number; y: number }> {
    const position = await mouse.getPosition();
    return this.mapToAiSpace(position.x, position.y);
  }

  /**
   * Gets the resolution that Claude should use
   */
  getAiResolution(): Resolution {
    return SCALE_DESTINATION;
  }
}