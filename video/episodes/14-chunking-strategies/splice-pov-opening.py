"""按原片时轴替换等长首镜，直接复制下一镜和已审旁白。"""

from pathlib import Path
from shutil import copyfile
import subprocess
import sys
import tempfile

import av

FPS = 30
SAMPLES_PER_FRAME = 48000 // FPS


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', *map(str, args)], check=True)


def copy_voice(source, destination, samples):
    options = {'movie_timescale': '48000', 'movflags': '+faststart'}
    with av.open(str(source)) as original, av.open(str(destination), 'w', options=options) as output:
        audio = original.streams.audio[0]
        stream = output.add_stream_from_template(audio)
        for packet in original.demux(audio):
            if packet.pts is None:
                continue
            if packet.pts >= samples:
                break
            packet.duration = min(packet.duration, samples - packet.pts)
            packet.stream = stream
            output.mux(packet)


def splice(opening, source, split, end, destination):
    no_metadata = ['-map_metadata', '-1', '-map_chapters', '-1']
    movie_clock = ['-video_track_timescale', '90000', '-movie_timescale', '48000']
    with tempfile.TemporaryDirectory(prefix='pov-media-', dir=destination.parent) as temp:
        work = Path(temp)
        copyfile(opening, work / 'opening.mp4')
        ffmpeg('-ss', f'{split / FPS:.9f}', '-i', source, '-map', '0:v:0', '-frames:v', end - split,
               '-c:v', 'copy', *no_metadata, '-video_track_timescale', '90000', work / 'continuation.mp4')
        timeline = work / 'parts.txt'
        timeline.write_text(f"ffconcat version 1.0\nfile 'opening.mp4'\n"
                            f"duration {split / FPS:.6f}\nfile 'continuation.mp4'\n")
        voice = work / 'original.m4a'
        copy_voice(source, voice, end * SAMPLES_PER_FRAME)
        ffmpeg('-f', 'concat', '-safe', 1, '-auto_convert', 0, '-i', timeline, '-i', voice,
               '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', *no_metadata, *movie_clock,
               '-movflags', '+faststart', destination)


if __name__ == '__main__':
    opening, source, split, end, destination = sys.argv[1:]
    splice(Path(opening), Path(source), int(split), int(end), Path(destination))
