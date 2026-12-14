/**
 * Alle Zahlen fürs Spielgefühl an einer Stelle (Balancing-Tabelle aus dem Konzept).
 * E = Spieleinheit, 10 E = 1 m.
 */

// Feld
export const FIELD_W = 540;
export const FIELD_H_MIN = 900;
export const FIELD_H_MAX = 1200;
export const MAX_DPR = 2;
export const UNITS_PER_METER = 10;

// Physik
export const FIXED_DT = 1 / 120;
export const GRAVITY = 1500; // E/s²
export const JUMP_V = 950; // E/s → ca. 300 E Sprunghöhe, 1,27 s Flugzeit
export const SPRING_MULT = 1.9; // Feder: ca. 1.080 E
export const HALF_MULT = 0.71; // Halbsprung: ca. 150 E
export const STOMP_HEIGHT_MULT = 1.2; // nach Draufspringen 20 % höher
export const SIDE_MAX = 420; // E/s
export const SIDE_ACCEL_TIME = 0.12; // s bis volles Seitentempo
export const SIDE_RELEASE_TIME = 0.15; // s bis Stillstand nach Loslassen
export const MAX_FALL_V = 1400; // E/s

// Figur
export const PLAYER_W = 40;
export const PLAYER_H = 44;
export const PLAYER_FOOT_HALF_W = 16;
export const PLAYER_HIT_HALF_W = 15; // Trefferfläche für Gefahren (etwas kleiner als die Figur)

// Kamera
export const CAMERA_FOLLOW = 0.45;

// Eingabe-Zonen
export const ZONE_LEFT_END = 0.44;
export const ZONE_RIGHT_START = 0.56;
export const HUD_H = 64;

// Abschnitte und Generator
export const SECTION_COUNT = 5;
export const SECTION_LEN = 12000; // 1.200 m
export const CHEST_AT = 0.5;
export const MARKER_EVERY = 5000; // 500 m
export const PLATFORM_H = 16;
export const HALF_PLATFORM_H = 26;
export const BOSS_FLOOR_H = 24;
export const PLATFORM_W_START = 96;
export const PLATFORM_W_END = 72;
export const GAP_START_MIN = 70;
export const GAP_START_MAX = 150;
export const GAP_END_MIN = 150;
export const GAP_END_MAX = 240; // 80 % der Sprunghöhe
export const GAP_AFTER_HALF = 120;
export const REACH_AFTER_HALF = 190; // seitlich nach Halbsprung (kürzere Flugzeit)
export const SIDE_REACH_START = 200;
export const SIDE_REACH_END = 250;
export const MAX_SIDE_DIST = 300;
export const EXTRA_CHANCE_START = 0.6;
export const EXTRA_CHANCE_END = 0.3;
export const SPRING_CHANCE = 0.045; // pro Hauptweg-Plattform
export const COIN_GROUP_EVERY = 600; // E → ca. 20 Gruppen à 3–5 = ca. 80 Münzen
export const COIN_R = 11;
export const MOVING_AMP_MIN = 40;
export const MOVING_AMP_MAX = 80;
export const BLINK_PERIOD = 2.2; // s
export const BLINK_ON = 0.6; // Anteil sichtbar

// Gegner
export const ENEMY_SPACING_START = 2500; // 1 pro 250 m
export const ENEMY_SPACING_END = 1200; // 1 pro 120 m
export const ENEMY_MIN_SPACING = 640; // höchstens 2 gleichzeitig sichtbar
export const ENEMY_BASE_HP = 40; // nach Test: 10 starb, bevor man ankam
export const ENEMY_BULLET_SPEED = 210;
export const SHOOTER_INTERVAL = 2.5;
export const ENEMY_COINS = 3;
export const ENEMY_HEART_CHANCE = 0.06;
export const STOMP_DAMAGE = 20;
export const STOMP_CLIMB_MULT = 4; // Aufsprung-Schaden beim Klettern ×4 (Gegnerleben ×4); gegen Bosse unverändert

// Treffer
export const INVULN_CLIMB = 1.0;
export const INVULN_BOSS = 1.2;
export const HITSTOP = 0.04;

// Boss
export const BOSS_FLOOR_OFFSET = 80; // Bossboden über dem unteren Rand
export const BOSS_CAMERA_PAN = 0.6;
export const BOSS_INTRO = 1.5;
export const BOSS_HOVER_MIN = 300;
export const BOSS_HOVER_MAX = 420;
export const BOSS_TIRED_HEIGHT = 90;
export const BOSS_TIRED_TIME = 3;
export const BOSS_TIRED_MULT = 1.5;
export const BOSS_HP = [600, 1100, 1700, 2400, 3200];
export const BOSS_COINS = [40, 80, 120, 160, 200];
export const SUMMIT_COINS = 500;
export const ENDLESS_HP_STEP = 0.4;
export const ENDLESS_WARN_STEP = 0.9;
export const WARN_MIN = 0.45;
export const FOCUS_TIME = 0.4;
export const FOCUS_BONUS = 0.5;
export const BOSS_JUMP_V = JUMP_V; // feste Sprunghöhe 300 E für alle
export const BOSS_ZOOM = 0.75; // Bosskampf gezoomt: sichtbar 720 E Breite
export const ZOOM_IN_TIME = 0.9;
export const ZOOM_OUT_TIME = 0.8;
export const BOSS_SIDE_MULT = 1.0; // Seitentempo im Bosskampf (Regler, Option 1,1)
export const BOSS_TOP_SCREEN_Y = 120; // Bildschirm-y der Oberkante des Kampfbereichs
export const BOSS_ZOOM_CHOICES = [0.67, 0.75, 0.8, 1.0];

// Ablauf
export const RESTART_LOCK = 0.5;

// Farben (fest, Paletten pro Abschnitt in data/sections.ts)
export const COLOR_INK = '#2B2D42';
export const COLOR_PLAYER = '#FFFFFF';
export const COLOR_DANGER = '#FF4D4D';
export const COLOR_DANGER2 = '#FF8A3D';
export const COLOR_COIN = '#FFC233';
