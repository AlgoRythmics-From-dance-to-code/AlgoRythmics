import { notFound } from 'next/navigation';
import AlgorithmDetailClient from './AlgorithmDetailClient';
import { getT } from '../../../../lib/i18n-server';
import { ALGORITHMS } from '../../../../lib/constants';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const isValid = ALGORITHMS.some((a) => a.id === id);
  if (!isValid) {
    return {
      title: t('algorithms.title'),
      description: t('algorithms.description'),
    };
  }
  return {
    title: t(`algorithms.list.${id}.name`),
    description: t(`algorithms.list.${id}.description`),
  };
}

export default async function AlgorithmDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ALGORITHMS.some((a) => a.id === id)) {
    notFound();
  }
  return <AlgorithmDetailClient id={id} />;
}
