<?php

declare(strict_types=1);

namespace App\Integrations\PlayIntegrity;

interface PlayIntegrityGateway
{
    /**
     * Decodes an integrity token with Google and returns its tokenPayloadExternal.
     *
     * @return array<string, mixed>
     *
     * @throws PlayIntegrityTokenRejectedException when Google rejects the token (400)
     * @throws PlayIntegrityUnavailableException when Google cannot answer, or the credentials cannot be used
     */
    public function decodeToken(string $token): array;
}
