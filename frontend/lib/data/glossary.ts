import raw from '@/content/glossary.json';
export const GLOSSARY = (raw as string[][]).map(([term, desc]) => ({ term, desc }));
