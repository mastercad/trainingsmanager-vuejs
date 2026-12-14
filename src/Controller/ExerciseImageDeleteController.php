<?php

declare(strict_types=1);

namespace App\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;

use function base64_decode;
use function basename;
use function file_exists;
use function preg_match;
use function unlink;

#[AsController]
final class ExerciseImageDeleteController extends AbstractController
{
    public function __invoke(int $id, string $fileName, string $dynamicContentDirectory): Response
    {
        $decoded = base64_decode($fileName, true);
        if (
            $decoded === false || $decoded !== basename($decoded)
            || ! preg_match('/\A[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp|bmp)\z/i', $decoded)
        ) {
            return $this->json(['success' => false], 400);
        }

        $filePathName = $dynamicContentDirectory . '/exercises/' . $id . '/' . $decoded;

        if (! file_exists($filePathName)) {
            return $this->json([
                'success' => true,
                'message' => 'File does not exists!'
            ]);
        }

        return $this->json(['success' => unlink($filePathName)]);
    }
}
