import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { IChords } from '../models/chords.interface';
import { ISearchTrack } from '../models/search-track.interface';
import { ITrack } from '../models/track.interface';
import { ChordProFormat } from './chordpro-format.service';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http: HttpClient = inject(HttpClient);

  public searchTracks(query: string): Observable<ISearchTrack[]> {
    return this.http.get<ISearchTrack[]>('track/search', { params: { query } });
  }

  public getTrack(trackId: string, format: ChordProFormat = 'songbookpro'): Observable<ITrack> {
    return this.http.get<ITrack>(`track/${trackId}`, { params: { format } });
  }

  public getTrackTemplate(format: ChordProFormat = 'songbookpro'): Observable<string> {
    return this.http.get<string>('track/template', { params: { format } });
  }

  public getChords(key: string): Observable<IChords> {
    return this.http.get<IChords>('chords/byKey', { params: { key } });
  }
}
