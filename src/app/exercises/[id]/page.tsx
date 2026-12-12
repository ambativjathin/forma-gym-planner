import { notFound } from "next/navigation";
import {
  getDatasetExerciseById,
  getMatchedFormaCatalogExercise,
} from "@/lib/workouts/exerciseLibrary";
import { ExerciseDetailView } from "@/components/ExerciseDetailView";

export default async function ExerciseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const exercise = getDatasetExerciseById(id);
  if (!exercise) {
    notFound();
  }
  const matchedCatalog = getMatchedFormaCatalogExercise(exercise.id);
  return (
    <ExerciseDetailView exercise={exercise} matchedCatalog={matchedCatalog} />
  );
}
