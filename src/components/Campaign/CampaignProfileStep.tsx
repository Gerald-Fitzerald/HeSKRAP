import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ContactProfile } from '@/types/contact-profile';
import { User, Building, MapPin, MessageSquare, ArrowRight } from 'lucide-react';

interface CampaignProfileStepProps {
  profile: ContactProfile;
  campaignName: string;
  campaignDescription: string;
  onProfileChange: (updates: Partial<ContactProfile>) => void;
  onCampaignNameChange: (name: string) => void;
  onCampaignDescriptionChange: (desc: string) => void;
  onNext: () => void;
}

export function CampaignProfileStep({
  profile,
  campaignName,
  campaignDescription,
  onProfileChange,
  onCampaignNameChange,
  onCampaignDescriptionChange,
  onNext,
}: CampaignProfileStepProps) {
  const handleFieldChange = (field: keyof ContactProfile, value: string) => {
    const updates: Partial<ContactProfile> = { [field]: value };
    
    // Auto-update fullName
    if (field === 'firstName' || field === 'lastName') {
      const firstName = field === 'firstName' ? value : profile.firstName;
      const lastName = field === 'lastName' ? value : profile.lastName;
      updates.fullName = `${firstName} ${lastName}`.trim();
    }
    
    onProfileChange(updates);
  };

  const isValid = profile.firstName && profile.email && campaignName;

  return (
    <div className="space-y-6">
      {/* Campaign Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Informations de la campagne</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="campaign-name">Nom de la campagne *</Label>
            <Input
              id="campaign-name"
              value={campaignName}
              onChange={(e) => onCampaignNameChange(e.target.value)}
              placeholder="Ex: Prospection agences web"
            />
          </div>
          <div>
            <Label htmlFor="campaign-desc">Description</Label>
            <Textarea
              id="campaign-desc"
              value={campaignDescription}
              onChange={(e) => onCampaignDescriptionChange(e.target.value)}
              placeholder="Description de l'objectif de cette campagne..."
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      {/* Profile */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <User className="h-5 w-5" />
            Profil de contact (vous)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Identity */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="firstName">Prénom *</Label>
              <Input
                id="firstName"
                value={profile.firstName}
                onChange={(e) => handleFieldChange('firstName', e.target.value)}
                placeholder="Jean"
              />
            </div>
            <div>
              <Label htmlFor="lastName">Nom</Label>
              <Input
                id="lastName"
                value={profile.lastName}
                onChange={(e) => handleFieldChange('lastName', e.target.value)}
                placeholder="Dupont"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={profile.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="contact@example.com"
              />
            </div>
            <div>
              <Label htmlFor="phone">Téléphone</Label>
              <Input
                id="phone"
                value={profile.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                placeholder="+33 6 12 34 56 78"
              />
            </div>
          </div>

          {/* Professional */}
          <div className="flex items-center gap-2 pt-2 text-muted-foreground">
            <Building className="h-4 w-4" />
            <span className="text-sm font-medium">Professionnel</span>
          </div>
          
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="company">Entreprise</Label>
              <Input
                id="company"
                value={profile.company}
                onChange={(e) => handleFieldChange('company', e.target.value)}
                placeholder="Ma Société"
              />
            </div>
            <div>
              <Label htmlFor="jobTitle">Poste</Label>
              <Input
                id="jobTitle"
                value={profile.jobTitle}
                onChange={(e) => handleFieldChange('jobTitle', e.target.value)}
                placeholder="Directeur Commercial"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="website">Site web</Label>
            <Input
              id="website"
              value={profile.website}
              onChange={(e) => handleFieldChange('website', e.target.value)}
              placeholder="https://example.com"
            />
          </div>

          {/* Location */}
          <div className="flex items-center gap-2 pt-2 text-muted-foreground">
            <MapPin className="h-4 w-4" />
            <span className="text-sm font-medium">Adresse</span>
          </div>

          <div>
            <Label htmlFor="address">Adresse</Label>
            <Input
              id="address"
              value={profile.address}
              onChange={(e) => handleFieldChange('address', e.target.value)}
              placeholder="123 rue Example"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="postalCode">Code postal</Label>
              <Input
                id="postalCode"
                value={profile.postalCode}
                onChange={(e) => handleFieldChange('postalCode', e.target.value)}
                placeholder="75001"
              />
            </div>
            <div>
              <Label htmlFor="city">Ville</Label>
              <Input
                id="city"
                value={profile.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                placeholder="Paris"
              />
            </div>
            <div>
              <Label htmlFor="country">Pays</Label>
              <Input
                id="country"
                value={profile.country}
                onChange={(e) => handleFieldChange('country', e.target.value)}
                placeholder="France"
              />
            </div>
          </div>

          {/* Message Template */}
          <div className="flex items-center gap-2 pt-2 text-muted-foreground">
            <MessageSquare className="h-4 w-4" />
            <span className="text-sm font-medium">Message par défaut</span>
          </div>

          <div>
            <Label htmlFor="subject">Sujet</Label>
            <Input
              id="subject"
              value={profile.subject}
              onChange={(e) => handleFieldChange('subject', e.target.value)}
              placeholder="Demande de contact"
            />
          </div>

          <div>
            <Label htmlFor="message">Message</Label>
            <Textarea
              id="message"
              value={profile.message}
              onChange={(e) => handleFieldChange('message', e.target.value)}
              placeholder="Bonjour, je souhaite vous contacter concernant..."
              rows={4}
            />
          </div>
        </CardContent>
      </Card>

      <Button 
        onClick={onNext} 
        disabled={!isValid}
        className="w-full"
        size="lg"
      >
        Continuer
        <ArrowRight className="h-4 w-4 ml-2" />
      </Button>
    </div>
  );
}
