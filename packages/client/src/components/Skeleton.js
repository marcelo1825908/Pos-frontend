import React from 'react';

/**
 * Reusable Skeleton component for loading states
 */
const Skeleton = ({ 
  variant = 'text', 
  width, 
  height, 
  className = '',
  count = 1,
  circle = false,
  rounded = true
}) => {
  const baseClasses = 'animate-pulse bg-gray-200 dark:bg-gray-700';
  
  const variantClasses = {
    text: 'h-4',
    heading: 'h-6',
    title: 'h-8',
    paragraph: 'h-3',
    avatar: circle ? 'rounded-full' : rounded ? 'rounded' : '',
    image: rounded ? 'rounded' : '',
    button: 'h-10 rounded',
    card: 'rounded-lg',
    table: 'h-12 rounded',
    list: 'h-16 rounded'
  };

  const style = {};
  if (width) style.width = width;
  if (height) style.height = height;

  const classes = `${baseClasses} ${variantClasses[variant] || ''} ${className}`;

  if (count > 1) {
    return (
      <>
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className={classes}
            style={style}
          />
        ))}
      </>
    );
  }

  return <div className={classes} style={style} />;
};

// Pre-built skeleton components for common use cases
export const SkeletonCard = ({ count = 3 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {Array.from({ length: count }).map((_, index) => (
      <div key={index} className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow">
        <Skeleton variant="image" height="200px" className="mb-4" />
        <Skeleton variant="title" width="80%" className="mb-2" />
        <Skeleton variant="text" width="60%" />
      </div>
    ))}
  </div>
);

export const SkeletonTable = ({ rows = 5, columns = 4 }) => (
  <div className="overflow-x-auto">
    <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
      <thead>
        <tr>
          {Array.from({ length: columns }).map((_, index) => (
            <th key={index} className="px-6 py-3">
              <Skeleton variant="heading" width="80%" />
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <tr key={rowIndex}>
            {Array.from({ length: columns }).map((_, colIndex) => (
              <td key={colIndex} className="px-6 py-4">
                <Skeleton variant="text" width={colIndex === 0 ? '90%' : '70%'} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const SkeletonList = ({ items = 5 }) => (
  <div className="space-y-3">
    {Array.from({ length: items }).map((_, index) => (
      <div key={index} className="flex items-center space-x-4 p-4 bg-white dark:bg-gray-800 rounded-lg">
        <Skeleton variant="avatar" width="48px" height="48px" circle />
        <div className="flex-1">
          <Skeleton variant="heading" width="60%" className="mb-2" />
          <Skeleton variant="text" width="40%" />
        </div>
      </div>
    ))}
  </div>
);

export const SkeletonGrid = ({ items = 6, columns = 3 }) => (
  <div className={`grid grid-cols-${columns} gap-4`}>
    {Array.from({ length: items }).map((_, index) => (
      <div key={index} className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow">
        <Skeleton variant="image" height="150px" className="mb-3 rounded" />
        <Skeleton variant="heading" width="90%" className="mb-2" />
        <Skeleton variant="text" width="70%" />
      </div>
    ))}
  </div>
);

export const SkeletonProductCard = ({ count = 8 }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
    {Array.from({ length: count }).map((_, index) => (
      <div key={index} className="bg-white dark:bg-gray-800 rounded-lg p-3 shadow-sm border border-gray-200 dark:border-gray-700">
        <Skeleton variant="image" height="100px" className="mb-2 rounded" />
        <Skeleton variant="text" width="80%" className="mb-1" />
        <Skeleton variant="text" width="50%" />
      </div>
    ))}
  </div>
);

export default Skeleton;

