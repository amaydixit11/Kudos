"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Character, charactersApi } from "@/lib/api/endpoints/characters.api";

const TRAITS: Record<string, string> = {
  spending: "spending",
  giving: "giving",
  herding: "follows the crowd",
  participation: "posting",
};

export default function CharactersPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["characters"],
    queryFn: charactersApi.getAll,
  });

  return (
    <div className="space-y-3 py-6">
      <h1 className="text-2xl font-black text-stone-900">Characters</h1>
      <p className="text-stone-600">
        Each one started with 100 tokens and visits about once a week. After a visit they write a private diary, which
        you can read here.
      </p>
      {isLoading && [...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 rounded-xl bg-stone-200" />)}
      {isError && <p className="font-bold text-red-600">Could not load the characters. Please try again.</p>}
      {data?.characters.map((character) => (
        <CharacterCard key={character.username} character={character} />
      ))}
    </div>
  );
}

function CharacterCard({ character }: { character: Character }) {
  const [latest, ...older] = [...character.diary].reverse();

  return (
    <Card className="gap-2 rounded-xl border-2 border-stone-900 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href={`/profile/${character.username}`} className="font-bold text-stone-900 hover:text-indigo-600">
            {character.display_name} <span className="font-normal text-stone-500">@{character.username}</span>
          </Link>
          <p className="text-sm text-stone-600">{character.bio}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="flex items-center justify-end gap-1 font-black text-indigo-600">
            <Coins className="h-4 w-4" />
            {character.token_balance.toFixed(1)}
          </p>
          <p className="text-xs text-stone-500">{character.total_tokens_earned.toFixed(1)} earned</p>
        </div>
      </div>
      <p className="flex flex-wrap gap-1.5 text-xs text-stone-700">
        {Object.entries(TRAITS).map(([trait, label]) => (
          <span key={trait} className="rounded-md border border-stone-300 bg-stone-50 px-1.5 py-0.5">
            {label}: <b>{character.traits[trait]?.replace("_", " ")}</b>
          </span>
        ))}
      </p>
      {latest && <DiaryNote {...latest} />}
      {older.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-bold text-indigo-600">Older diary notes ({older.length})</summary>
          <div className="mt-2 space-y-2">
            {older.map((note) => (
              <DiaryNote key={note.week} {...note} />
            ))}
          </div>
        </details>
      )}
    </Card>
  );
}

function DiaryNote({ week, note }: { week: number; note: string }) {
  return (
    <p className="whitespace-pre-wrap border-l-4 border-indigo-200 pl-3 text-sm text-stone-700">
      <b>Week {week}.</b> {note}
    </p>
  );
}
