import { Link } from '@tanstack/react-router'
import { FileQuestionMark, House } from 'lucide-react'
import { APP_HOME } from '#/lib/app.ts'
import { Button } from '#/components/ui/button.tsx'
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '#/components/ui/card.tsx'

export function NotFound() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <FileQuestionMark className="size-5" />
          </div>
          <CardTitle>Page not found</CardTitle>
          <CardDescription>
            The page you are looking for does not exist or has been moved.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button nativeButton={false} render={<Link to={APP_HOME} />}>
            <House />
            Go to home page
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
