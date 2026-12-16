import { cloneElement } from 'react'
import { cva } from 'class-variance-authority'
import { cn } from '../../lib/utils.js'

const buttonVariants = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      light: 'button-light',
      outline: 'button-outline',
    },
  },
  defaultVariants: { variant: 'primary' },
})

export function Button({ asChild = false, variant = 'primary', className, children, ...props }) {
  const classes = buttonVariants({ variant, className })

  if (asChild) {
    return cloneElement(children, {
      ...props,
      className: cn(classes, children.props.className),
    })
  }

  return <button className={classes} {...props}>{children}</button>
}
