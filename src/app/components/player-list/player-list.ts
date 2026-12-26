import { Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { cardInfo } from '../../app.properties';
import { Card, PlayerDto } from '../../services/api/api.models';
import { RoomStore } from '../../services/room-store/room-store';

/** Zysk gracza z rundy w częściach: postawione na poprawną odpowiedź, dodatek z x2 i z podatku. */
export interface RoundGain {
  bet: number;
  double: number;
  tax: number;
}

/** Lista graczy; z `showScores` jako ranking z punktami, z `gains` dodatkowo z punktami zdobytymi w rundzie. */
@Component({
  selector: 'app-player-list',
  imports: [MatIconModule],
  template: `
    <ol [class.ranked]="showScores()" [class.compact]="gains()">
      @for (player of players(); track player.id; let i = $index) {
        <li
          [class.me]="player.id === store.myId()"
          [class.winner]="highlightIds().includes(player.id)"
          [class.out]="player.eliminatedInRound !== null"
        >
          @if (showScores()) {
            <span class="place app-chip" [class.gold]="i === 0">{{ i + 1 }}</span>
          }
          <!-- nick (z dopiskiem hosta) zajmuje resztę wiersza, karty zawsze pod nim; za długi nick ucina się „…” -->
          <span class="who">
            <span class="name-line">
              <span class="nick" [title]="player.nick">{{ player.nick }}</span>
              @if (showHost() && player.isHost) {
                <span class="tag">(host)</span>
              }
              <!-- eliminacja: od rundy odpadnięcia (mniej niż 100 pkt) — brak punktów na dalszą grę -->
              @if (player.eliminatedInRound !== null) {
                <span class="tag eliminated" [title]="'Brak punktów na dalszą grę od rundy ' + player.eliminatedInRound">
                  Bankrut
                </span>
              }
            </span>
            @if (showCards() && player.cards.length) {
              <span class="cards" role="img" [attr.aria-label]="'Karty: ' + cardNames(player)">
                @for (card of player.cards; track card) {
                  <mat-icon aria-hidden="true" [title]="cardInfo(card).name">{{ cardInfo(card).icon }}</mat-icon>
                }
              </span>
            }
          </span>
          @if (gains(); as g) {
            @let gain = g[player.id];
            @let bonus = gain ? gain.double + gain.tax : 0;
            <span
              class="gain"
              [class.zero]="!gain || (!gain.bet && !bonus)"
              [class.loss]="gain && gain.bet + bonus < 0"
              [attr.title]="gain ? gainTitle(gain) : null"
            >
              <span class="bet">{{ gain ? signed(gain.bet) : '—' }}</span>
              @if (hasBonus()) {
                <span class="bonus">{{ bonus ? signed(bonus) : '' }}</span>
              }
            </span>
          }
          @if (showScores()) {
            <span class="score">{{ player.score }}</span>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 12px;
      background: var(--mat-sys-surface-container);
    }
    li.me {
      /* do środka — w przewijanej sekcji obrys na zewnątrz byłby ucięty */
      outline: 1px solid var(--mat-sys-primary);
      outline-offset: -1px;
    }
    li.winner {
      background: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
    }
    /* miejsce jako żeton (.app-chip w styles.scss), pierwsze — złote */
    .place {
      --chip-size: 26px;
    }
    /* reszta wiersza poza miejscem i punktami (te się nie kurczą): nick, a pod nim ikony kart */
    .who {
      flex: 1 1 0;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
    }
    .name-line {
      max-width: 100%;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .tag {
      flex-shrink: 0;
    }
    li > :not(.who) {
      flex-shrink: 0;
    }
    /* nick w jednej linii; dłuższy niż cała szerokość ucina się „…” */
    .nick {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font: var(--mat-sys-body-large);
    }
    .tag {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-medium);
    }
    /* niezagrane karty — małe ikony pod nickiem */
    .cards {
      max-width: 100%;
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      color: var(--mat-sys-on-surface-variant);
    }
    .cards mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }
    .score {
      margin-left: auto;
      font: var(--mat-sys-title-medium);
    }
    /* punkty z rundy: mniejsze, przed sumą; obie kolumny o stałej szerokości, wyrównane do prawej */
    .gain {
      margin-left: auto;
      display: inline-flex;
      align-items: baseline;
      white-space: nowrap;
      font: var(--mat-sys-label-medium);
      color: var(--mat-sys-primary);
    }
    .gain .bet {
      min-width: 32px;
      text-align: right;
    }
    /* dodatki (x2, podatek) — mniejsze, tuż za postawionymi; stała szerokość, żeby kolumny się zgadzały */
    .gain .bonus {
      min-width: 26px;
      padding-left: 1px;
      font: var(--mat-sys-label-small);
      color: var(--mat-sys-tertiary);
    }
    .gain.loss {
      color: var(--mat-sys-error);
    }
    /* eliminacja: bankrut — cały wiersz w szarościach (także złote miejsce i czerwona strata) i przygaszony */
    li.out {
      filter: grayscale(1);
      opacity: 0.5;
    }
    .tag.eliminated {
      padding: 0 6px;
      border-radius: 6px;
      border: 1px solid currentColor;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .gain.zero {
      color: var(--mat-sys-on-surface-variant);
    }
    .gain + .score {
      margin-left: 0;
      width: 40px;
      text-align: right;
    }

    /* ranking — wszystkie fonty powiększone o ten sam współczynnik */
    .ranked {
      --scale: 1.25;
    }
    .ranked .nick {
      font-size: calc(var(--mat-sys-body-large-size) * var(--scale));
      line-height: calc(var(--mat-sys-body-large-line-height) * var(--scale));
    }
    .ranked .gain {
      font-size: calc(var(--mat-sys-label-medium-size) * var(--scale));
      line-height: calc(var(--mat-sys-label-medium-line-height) * var(--scale));
    }
    .ranked .score {
      font-size: calc(var(--mat-sys-title-medium-size) * var(--scale));
      line-height: calc(var(--mat-sys-title-medium-line-height) * var(--scale));
    }
    /* podsumowanie rundy — niższe wiersze i fonty o stopień mniejsze */
    .ranked.compact {
      --scale: 1.125;
    }
    .compact li {
      padding: 4px 12px;
    }
    /* nick bez powiększenia — jak w lobby */
    .ranked.compact .nick {
      font: var(--mat-sys-body-large);
    }
    .ranked .place {
      --chip-size: calc(24px * var(--scale));
    }
    .ranked .gain .bet {
      min-width: calc(32px * var(--scale));
    }
    .ranked .gain .bonus {
      min-width: calc(26px * var(--scale));
      font-size: calc(var(--mat-sys-label-small-size) * var(--scale));
      line-height: calc(var(--mat-sys-label-small-line-height) * var(--scale));
    }
    .ranked .gain + .score {
      width: calc(40px * var(--scale));
    }
  `,
})
export class PlayerList {
  protected readonly store = inject(RoomStore);

  readonly players = input.required<PlayerDto[]>();
  readonly showScores = input(false);
  /** Dopisek „(host)” przy hoście — tylko w lobby. */
  readonly showHost = input(false);
  readonly highlightIds = input<string[]>([]);
  /** Punkty zdobyte w rundzie (id gracza → zysk); gracze spoza rundy mają „—”. */
  readonly gains = input<Record<string, RoundGain> | null>(null);
  /** Ikonki niezagranych kart przy graczach. */
  readonly showCards = input(false);

  /** Ktoś ma dodatki — wtedy każdy wiersz rezerwuje na nie miejsce, żeby liczby były w kolumnach. */
  protected readonly hasBonus = computed(() =>
    Object.values(this.gains() ?? {}).some((g) => g.double + g.tax !== 0),
  );

  /** Liczba ze znakiem: „+40”, „−40”, „0” bez znaku. */
  signed(n: number): string {
    return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
  }

  /** Opis karty w trybie bieżącej gry. */
  protected readonly cardInfo = (card: Card) => cardInfo(card, this.store.state()?.settings.mode);

  /** Podpowiedź po najechaniu: z czego składa się zysk z rundy. */
  gainTitle(gain: RoundGain): string {
    const parts = [`zakład ${this.signed(gain.bet)}`];
    if (gain.double) {
      parts.push(`x2 ${this.signed(gain.double)}`);
    }
    if (gain.tax) {
      parts.push(`${this.cardInfo('TAX').name.toLowerCase()} ${this.signed(gain.tax)}`);
    }
    return parts.join(', ');
  }

  cardNames(player: PlayerDto): string {
    return player.cards.map((c) => this.cardInfo(c).name).join(', ');
  }
}
