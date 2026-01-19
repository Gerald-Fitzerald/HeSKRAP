import { useState, useEffect } from 'react';
import { ContactProfile, createEmptyProfile } from '@/types/contact-profile';

const STORAGE_KEY = 'contact-profiles';

export function useContactProfiles() {
  const [profiles, setProfiles] = useState<ContactProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ContactProfile[];
        setProfiles(parsed);
        if (parsed.length > 0 && !selectedProfileId) {
          setSelectedProfileId(parsed[0].id);
        }
      } catch (e) {
        console.error('Failed to parse stored profiles:', e);
      }
    }
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    if (profiles.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    }
  }, [profiles]);

  const addProfile = (profile?: Partial<ContactProfile>) => {
    const newProfile = { ...createEmptyProfile(), ...profile };
    setProfiles(prev => [...prev, newProfile]);
    setSelectedProfileId(newProfile.id);
    return newProfile;
  };

  const updateProfile = (id: string, updates: Partial<ContactProfile>) => {
    setProfiles(prev => 
      prev.map(p => 
        p.id === id 
          ? { ...p, ...updates, updatedAt: new Date().toISOString() }
          : p
      )
    );
  };

  const deleteProfile = (id: string) => {
    setProfiles(prev => {
      const newProfiles = prev.filter(p => p.id !== id);
      if (selectedProfileId === id && newProfiles.length > 0) {
        setSelectedProfileId(newProfiles[0].id);
      } else if (newProfiles.length === 0) {
        setSelectedProfileId(null);
      }
      return newProfiles;
    });
  };

  const duplicateProfile = (id: string) => {
    const source = profiles.find(p => p.id === id);
    if (source) {
      const newProfile = {
        ...source,
        id: crypto.randomUUID(),
        name: `${source.name} (copie)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setProfiles(prev => [...prev, newProfile]);
      setSelectedProfileId(newProfile.id);
      return newProfile;
    }
    return null;
  };

  const selectedProfile = profiles.find(p => p.id === selectedProfileId) || null;

  return {
    profiles,
    selectedProfile,
    selectedProfileId,
    setSelectedProfileId,
    addProfile,
    updateProfile,
    deleteProfile,
    duplicateProfile,
  };
}
