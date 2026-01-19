import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Copy, Trash2, User } from 'lucide-react';
import { useContactProfiles } from '@/hooks/useContactProfiles';
import { ContactProfile, INTENT_TO_PROFILE_FIELD } from '@/types/contact-profile';

export function ContactProfileManager() {
  const {
    profiles,
    selectedProfile,
    selectedProfileId,
    setSelectedProfileId,
    addProfile,
    updateProfile,
    deleteProfile,
    duplicateProfile,
  } = useContactProfiles();

  const handleFieldChange = (field: keyof ContactProfile, value: string) => {
    if (selectedProfileId) {
      const updates: Partial<ContactProfile> = { [field]: value };
      
      // Auto-update fullName if firstName or lastName changes
      if (field === 'firstName' || field === 'lastName') {
        const firstName = field === 'firstName' ? value : selectedProfile?.firstName || '';
        const lastName = field === 'lastName' ? value : selectedProfile?.lastName || '';
        updates.fullName = `${firstName} ${lastName}`.trim();
      }
      
      updateProfile(selectedProfileId, updates);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <User className="h-5 w-5" />
          Profil de contact
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Profile selector */}
        <div className="flex gap-2">
          <Select value={selectedProfileId || ''} onValueChange={setSelectedProfileId}>
            <SelectTrigger className="flex-1">
              <SelectValue placeholder="Sélectionner un profil" />
            </SelectTrigger>
            <SelectContent>
              {profiles.map(p => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="icon" variant="outline" onClick={() => addProfile()}>
            <Plus className="h-4 w-4" />
          </Button>
          {selectedProfile && (
            <>
              <Button size="icon" variant="outline" onClick={() => duplicateProfile(selectedProfileId!)}>
                <Copy className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="outline" onClick={() => deleteProfile(selectedProfileId!)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>

        {profiles.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <User className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>Aucun profil créé</p>
            <Button variant="outline" className="mt-2" onClick={() => addProfile()}>
              <Plus className="h-4 w-4 mr-2" />
              Créer un profil
            </Button>
          </div>
        )}

        {selectedProfile && (
          <div className="space-y-4">
            {/* Profile name */}
            <div>
              <Label htmlFor="profile-name">Nom du profil</Label>
              <Input
                id="profile-name"
                value={selectedProfile.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                placeholder="Commercial, Support, etc."
              />
            </div>

            {/* Identity section */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="firstName">Prénom</Label>
                <Input
                  id="firstName"
                  value={selectedProfile.firstName}
                  onChange={(e) => handleFieldChange('firstName', e.target.value)}
                  placeholder="Jean"
                />
              </div>
              <div>
                <Label htmlFor="lastName">Nom</Label>
                <Input
                  id="lastName"
                  value={selectedProfile.lastName}
                  onChange={(e) => handleFieldChange('lastName', e.target.value)}
                  placeholder="Dupont"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={selectedProfile.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  placeholder="contact@example.com"
                />
              </div>
              <div>
                <Label htmlFor="phone">Téléphone</Label>
                <Input
                  id="phone"
                  value={selectedProfile.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  placeholder="+33 6 12 34 56 78"
                />
              </div>
            </div>

            {/* Professional section */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="company">Entreprise</Label>
                <Input
                  id="company"
                  value={selectedProfile.company}
                  onChange={(e) => handleFieldChange('company', e.target.value)}
                  placeholder="Ma Société"
                />
              </div>
              <div>
                <Label htmlFor="jobTitle">Poste</Label>
                <Input
                  id="jobTitle"
                  value={selectedProfile.jobTitle}
                  onChange={(e) => handleFieldChange('jobTitle', e.target.value)}
                  placeholder="Directeur Commercial"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="website">Site web</Label>
              <Input
                id="website"
                value={selectedProfile.website}
                onChange={(e) => handleFieldChange('website', e.target.value)}
                placeholder="https://example.com"
              />
            </div>

            {/* Location section */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="address">Adresse</Label>
                <Input
                  id="address"
                  value={selectedProfile.address}
                  onChange={(e) => handleFieldChange('address', e.target.value)}
                  placeholder="123 rue Example"
                />
              </div>
              <div>
                <Label htmlFor="city">Ville</Label>
                <Input
                  id="city"
                  value={selectedProfile.city}
                  onChange={(e) => handleFieldChange('city', e.target.value)}
                  placeholder="Paris"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="postalCode">Code postal</Label>
                <Input
                  id="postalCode"
                  value={selectedProfile.postalCode}
                  onChange={(e) => handleFieldChange('postalCode', e.target.value)}
                  placeholder="75001"
                />
              </div>
              <div>
                <Label htmlFor="country">Pays</Label>
                <Input
                  id="country"
                  value={selectedProfile.country}
                  onChange={(e) => handleFieldChange('country', e.target.value)}
                  placeholder="France"
                />
              </div>
            </div>

            {/* Message templates */}
            <div>
              <Label htmlFor="subject">Sujet par défaut</Label>
              <Input
                id="subject"
                value={selectedProfile.subject}
                onChange={(e) => handleFieldChange('subject', e.target.value)}
                placeholder="Demande de contact"
              />
            </div>

            <div>
              <Label htmlFor="message">Message par défaut</Label>
              <Textarea
                id="message"
                value={selectedProfile.message}
                onChange={(e) => handleFieldChange('message', e.target.value)}
                placeholder="Bonjour, je souhaite vous contacter concernant..."
                rows={4}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
